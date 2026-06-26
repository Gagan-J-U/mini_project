from sqlalchemy.orm import Session

from app.models.chunk import Chunk


def expand_chunks(
    db: Session,
    chunk_ids: list[str]
):
    """
    Expands retrieved chunks by section.

    If one chunk from a section is retrieved,
    return every chunk belonging to that section.

    Falls back to neighbouring chunks when
    section metadata is unavailable.
    """

    if not chunk_ids:
        return []

    retrieved = (
        db.query(Chunk)
        .filter(
            Chunk.id.in_(chunk_ids)
        )
        .all()
    )

    expanded = {}

    for chunk in retrieved:

        # ----------------------------------
        # Section Expansion
        # ----------------------------------

        if chunk.section_title:

            section_chunks = (
                db.query(Chunk)
                .filter(
                    Chunk.document_id == chunk.document_id,
                    Chunk.section_title == chunk.section_title
                )
                .order_by(
                    Chunk.chunk_index
                )
                .all()
            )

            for c in section_chunks:
                expanded[c.id] = c

            continue

        # ----------------------------------
        # Fallback
        # ----------------------------------

        neighbour_chunks = (
            db.query(Chunk)
            .filter(
                Chunk.document_id == chunk.document_id,
                Chunk.chunk_index.between(
                    chunk.chunk_index - 1,
                    chunk.chunk_index + 1
                )
            )
            .order_by(
                Chunk.chunk_index
            )
            .all()
        )

        for c in neighbour_chunks:
            expanded[c.id] = c

    return list(expanded.values())