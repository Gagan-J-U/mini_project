from sqlalchemy.orm import Session

from app.models.figure import Figure

from app.embeddings.embedding_service import (
    generate_embedding
)

from app.vision.siglip_text_embedding_service import (
    generate_siglip_text_embedding
)

from app.vectorstore.figure_caption_faiss import (
    search_caption_index
)

from app.vectorstore.figure_image_faiss import (
    search_image_index
)

from app.rag.figure_rank_fusion import (
    reciprocal_rank_fusion
)


def retrieve_figures(

    db: Session,

    workspace_id: str,

    subject_id: str,

    query: str,

    retrieved_chunks=None,

    top_k: int = 5
):

    # ==================================
    # Collect Retrieved Pages/Documents
    # ==================================

    retrieved_pages = set()

    expanded_pages = set()

    retrieved_document_ids = set()

    if retrieved_chunks:

        for chunk in retrieved_chunks:

            retrieved_document_ids.add(
                chunk["document_id"]
            )

            start_page = chunk.get(
                "start_page"
            )

            end_page = chunk.get(
                "end_page"
            )

            if start_page is None:
                continue

            if end_page is None:
                end_page = start_page

            for page in range(
                start_page,
                end_page + 1
            ):

                retrieved_pages.add(page)

                expanded_pages.add(page)

                if page > 1:
                    expanded_pages.add(page - 1)

                expanded_pages.add(page + 1)

    # ==================================
    # Retrieve Figures From Pages
    # ==================================

    page_figures = []

    if expanded_pages and retrieved_document_ids:

        page_figures = (

            db.query(Figure)

            .filter(

                Figure.document_id.in_(
                    retrieved_document_ids
                ),

                Figure.page_number.in_(
                    expanded_pages
                )

            )

            .order_by(

                Figure.page_number,

                Figure.figure_index

            )

            .all()

        )

    # ==================================
    # Caption Search (BGE)
    # ==================================

    caption_query_embedding = (
        generate_embedding(
            query
        )
    )

    caption_results = (
        search_caption_index(

            workspace_id=workspace_id,

            subject_id=subject_id,

            query_embedding=caption_query_embedding,

            top_k=20
        )
    )

    # ==================================
    # Image Search (SigLIP)
    # ==================================

    image_query_embedding = (
        generate_siglip_text_embedding(
            query
        )
    )

    image_results = (
        search_image_index(

            workspace_id=workspace_id,

            subject_id=subject_id,

            query_embedding=image_query_embedding,

            top_k=20
        )
    )

    # ==================================
    # Rank Fusion
    # ==================================

    fused_results = reciprocal_rank_fusion(

        caption_results,

        image_results

    )

    # ==================================
    # Merge Results
    # ==================================

    merged_figure_ids = []

    # 1. Page figures first

    for figure in page_figures:

        if figure.id not in merged_figure_ids:

            merged_figure_ids.append(
                figure.id
            )

    # 2. Fill remaining slots using semantic search

    max_semantic = max(

        0,

        top_k - len(merged_figure_ids)

    )

    semantic_added = 0

    for figure_id, _ in fused_results:

        if figure_id in merged_figure_ids:
            continue

        if semantic_added >= max_semantic:
            break

        merged_figure_ids.append(
            figure_id
        )

        semantic_added += 1

    if not merged_figure_ids:

        return []

    figures = (

        db.query(Figure)

        .filter(
            Figure.id.in_(
                merged_figure_ids
            )
        )

        .all()

    )

    figure_map = {

        figure.id: figure

        for figure in figures

    }

    results = []

    for figure_id in merged_figure_ids:

        figure = figure_map.get(
            figure_id
        )

        if not figure:
            continue

        results.append({

            "figure_id": figure.id,

            "page_number": figure.page_number,

            "caption": figure.caption,

            "image_path": figure.image_path,

            "width": figure.width,

            "height": figure.height

        })

    return results