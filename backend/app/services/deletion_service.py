import os
import shutil
from pathlib import Path

import numpy as np
from fastapi import HTTPException
from fastapi import status
from sqlalchemy.orm import Session

from app.embeddings.embedding_service import generate_embeddings
from app.ingestion.chunk_embedding_builder import build_chunk_embedding_text
from app.models.chunk import Chunk
from app.models.conversation import Conversation
from app.models.document import Document
from app.models.figure import Figure
from app.models.message import Message
from app.models.subject import Subject
from app.models.workspace import Workspace
from app.models.workspace_invitation import WorkspaceInvitation
from app.models.workspace_member import WorkspaceMember
from app.models.workspace_message import WorkspaceMessage
from app.rag.bm25_cache import bm25_cache
from app.services.figure_caption_index_service import index_figure_captions
from app.services.figure_image_index_service import index_figure_images
from app.services.workspace_access_service import verify_workspace_role
from app.vectorstore import faiss_service
from app.vectorstore import figure_caption_faiss
from app.vectorstore import figure_image_faiss


def _remove_file(path: str | None) -> None:
    if not path:
        return
    try:
        Path(path).unlink(missing_ok=True)
    except OSError:
        pass


def _remove_tree(path: str | None) -> None:
    if not path:
        return
    shutil.rmtree(path, ignore_errors=True)


def _remove_empty_parents(path: str | None, stop_at: str = "uploads") -> None:
    if not path:
        return

    current = Path(path).parent
    stop = Path(stop_at)

    while True:
        if current == stop or str(current) in ("", "."):
            return
        try:
            current.rmdir()
        except OSError:
            return
        current = current.parent


def _document_files(document: Document) -> list[str]:
    paths = [document.file_path]
    paths.extend(figure.image_path for figure in document.figures)
    paths.append(os.path.join("uploads", "images", document.id))
    return [path for path in paths if path]


def _remove_message_figure_references(
    db: Session,
    figure_ids: set[str]
) -> None:
    if not figure_ids:
        return

    messages = (
        db.query(Message)
        .filter(Message.referenced_figures.isnot(None))
        .all()
    )

    for message in messages:
        figures = message.referenced_figures
        if not isinstance(figures, list):
            continue

        filtered = [
            figure
            for figure in figures
            if not (
                isinstance(figure, dict)
                and figure.get("figure_id") in figure_ids
            )
        ]

        if len(filtered) != len(figures):
            message.referenced_figures = filtered
            db.add(message)


def _rebuild_subject_indexes(
    db: Session,
    workspace_id: str,
    subject_id: str
) -> None:
    faiss_service.delete_subject_directory(
        workspace_id,
        subject_id
    )
    figure_caption_faiss.delete_subject_directory(
        workspace_id,
        subject_id
    )
    figure_image_faiss.delete_subject_directory(
        workspace_id,
        subject_id
    )

    chunks = (
        db.query(Chunk)
        .join(Document, Document.id == Chunk.document_id)
        .filter(Document.subject_id == subject_id)
        .order_by(Document.uploaded_at.asc(), Chunk.chunk_index.asc())
        .all()
    )

    if chunks:
        texts = [
            build_chunk_embedding_text(chunk)
            for chunk in chunks
        ]
        embeddings = generate_embeddings(texts)
        faiss_service.add_embeddings(
            workspace_id=workspace_id,
            subject_id=subject_id,
            embeddings=np.array(
                embeddings,
                dtype=np.float32
            ),
            chunk_ids=[chunk.id for chunk in chunks],
        )
        faiss_service.replace_bm25_corpus(
            workspace_id=workspace_id,
            subject_id=subject_id,
            chunks=[
                {
                    "chunk_id": chunk.id,
                    "text": build_chunk_embedding_text(chunk),
                }
                for chunk in chunks
            ],
        )

    figures = (
        db.query(Figure)
        .join(Document, Document.id == Figure.document_id)
        .filter(Document.subject_id == subject_id)
        .order_by(Document.uploaded_at.asc(), Figure.page_number.asc())
        .all()
    )

    if figures:
        index_figure_captions(
            workspace_id=workspace_id,
            subject_id=subject_id,
            figures=figures,
        )
        index_figure_images(
            workspace_id=workspace_id,
            subject_id=subject_id,
            figures=figures,
        )

    bm25_cache.invalidate(
        workspace_id=workspace_id,
        subject_id=subject_id
    )


def _delete_subject_vectors(
    workspace_id: str,
    subject_id: str
) -> None:
    faiss_service.delete_subject_directory(
        workspace_id,
        subject_id
    )
    figure_caption_faiss.delete_subject_directory(
        workspace_id,
        subject_id
    )
    figure_image_faiss.delete_subject_directory(
        workspace_id,
        subject_id
    )
    bm25_cache.invalidate(
        workspace_id=workspace_id,
        subject_id=subject_id
    )


def delete_document(
    db: Session,
    document_id: str,
    user_id: str
) -> dict:
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    subject = db.get(Subject, document.subject_id)
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subject not found",
        )

    verify_workspace_role(
        db=db,
        workspace_id=subject.workspace_id,
        user_id=user_id,
        minimum_role="editor",
    )

    workspace_id = subject.workspace_id
    subject_id = subject.id
    file_paths = _document_files(document)
    figure_ids = {
        figure.id
        for figure in document.figures
    }

    try:
        _remove_message_figure_references(
            db=db,
            figure_ids=figure_ids,
        )
        db.delete(document)
        db.commit()
    except Exception:
        db.rollback()
        raise

    for path in file_paths:
        if os.path.isdir(path):
            _remove_tree(path)
        else:
            _remove_file(path)
            _remove_empty_parents(path)

    _rebuild_subject_indexes(
        db=db,
        workspace_id=workspace_id,
        subject_id=subject_id,
    )

    return {
        "id": document_id,
        "deleted": True
    }


def delete_subject(
    db: Session,
    subject_id: str,
    user_id: str
) -> dict:
    subject = db.get(Subject, subject_id)
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subject not found",
        )

    verify_workspace_role(
        db=db,
        workspace_id=subject.workspace_id,
        user_id=user_id,
        minimum_role="editor",
    )

    workspace_id = subject.workspace_id
    file_paths = [
        path
        for document in subject.documents
        for path in _document_files(document)
    ]

    try:
        conversations = (
            db.query(Conversation)
            .filter(Conversation.subject_id == subject_id)
            .all()
        )
        for conversation in conversations:
            db.query(Message).filter(
                Message.conversation_id == conversation.id
            ).delete(synchronize_session=False)
            db.delete(conversation)

        db.delete(subject)
        db.commit()
    except Exception:
        db.rollback()
        raise

    for path in file_paths:
        if os.path.isdir(path):
            _remove_tree(path)
        else:
            _remove_file(path)
            _remove_empty_parents(path)

    _remove_tree(
        os.path.join(
            "uploads",
            str(subject_id)
        )
    )
    _delete_subject_vectors(
        workspace_id=workspace_id,
        subject_id=subject_id,
    )

    return {
        "id": subject_id,
        "deleted": True
    }


def delete_workspace(
    db: Session,
    workspace_id: str,
    user_id: str
) -> dict:
    workspace = verify_workspace_role(
        db=db,
        workspace_id=workspace_id,
        user_id=user_id,
        minimum_role="owner",
    )

    subject_ids = [subject.id for subject in workspace.subjects]
    file_paths = [
        path
        for subject in workspace.subjects
        for document in subject.documents
        for path in _document_files(document)
    ]

    try:
        conversations = (
            db.query(Conversation)
            .filter(Conversation.workspace_id == workspace_id)
            .all()
        )
        for conversation in conversations:
            db.query(Message).filter(
                Message.conversation_id == conversation.id
            ).delete(synchronize_session=False)
            db.delete(conversation)

        db.query(WorkspaceMessage).filter(
            WorkspaceMessage.workspace_id == workspace_id
        ).delete(synchronize_session=False)
        db.query(WorkspaceInvitation).filter(
            WorkspaceInvitation.workspace_id == workspace_id
        ).delete(synchronize_session=False)
        db.query(WorkspaceMember).filter(
            WorkspaceMember.workspace_id == workspace_id
        ).delete(synchronize_session=False)

        db.delete(workspace)
        db.commit()
    except Exception:
        db.rollback()
        raise

    for path in file_paths:
        if os.path.isdir(path):
            _remove_tree(path)
        else:
            _remove_file(path)
            _remove_empty_parents(path)

    for subject_id in subject_ids:
        _remove_tree(
            os.path.join(
                "uploads",
                str(subject_id)
            )
        )
        bm25_cache.invalidate(
            workspace_id=workspace_id,
            subject_id=subject_id
        )

    faiss_service.delete_workspace_directory(workspace_id)
    figure_caption_faiss.delete_workspace_directory(workspace_id)
    figure_image_faiss.delete_workspace_directory(workspace_id)

    return {
        "id": workspace_id,
        "deleted": True
    }
