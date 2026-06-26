import os
from typing import Iterator

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user
from app.core.database import get_db
from app.models.document import Document
from app.models.subject import Subject
from app.models.user import User
from app.services.workspace_access_service import verify_workspace_access

router = APIRouter(prefix="/documents", tags=["Documents"])


def _iter_file_chunks(path: str, chunk_size: int = 1024 * 1024) -> Iterator[bytes]:
    with open(path, "rb") as f:
        while True:
            chunk = f.read(chunk_size)
            if not chunk:
                break
            yield chunk


@router.get("/view/{document_id}/metadata")
def document_metadata(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    subject = db.query(Subject).filter(Subject.id == doc.subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    verify_workspace_access(
        db=db,
        workspace_id=subject.workspace_id,
        user_id=current_user.id,
    )

    return {
        "id": doc.id,
        "filename": doc.filename,
        "mime_type": doc.mime_type,
        "file_size": doc.file_size,
        "uploaded_at": doc.uploaded_at,
        "processing_status": doc.processing_status,
    }


@router.get("/view/{document_id}/download")
def secure_document_download(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    chunk_size: int = Query(
        1024 * 1024,
        ge=1024 * 8,
        le=1024 * 1024 * 8,
    ),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    subject = db.query(Subject).filter(Subject.id == doc.subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    verify_workspace_access(
        db=db,
        workspace_id=subject.workspace_id,
        user_id=current_user.id,
    )

    if not os.path.exists(doc.file_path):
        raise HTTPException(status_code=404, detail="File not found")

    headers = {}
    if doc.mime_type:
        headers["Content-Type"] = doc.mime_type

    filename = doc.filename or f"document-{doc.id}.pdf"
    headers["Content-Disposition"] = f"inline; filename=\"{filename}\""

    response = StreamingResponse(
        _iter_file_chunks(doc.file_path, chunk_size=chunk_size),
        media_type=doc.mime_type or "application/pdf",
        headers=headers,
    )
    return response

