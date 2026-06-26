def build_chunk_embedding_text(chunk):

    lines = []

    # ==========================================
    # Document Structure
    # ==========================================

    if chunk.parent_section:
        lines.append(
            f"Parent Section: {chunk.parent_section}"
        )

    if chunk.section_title:
        lines.append(
            f"Section Title: {chunk.section_title}"
        )

    if chunk.hierarchy_level is not None:
        lines.append(
            f"Heading Level: {chunk.hierarchy_level}"
        )

    # ==========================================
    # Location
    # ==========================================

    if chunk.start_page is not None:

        if (
            chunk.end_page is not None
            and
            chunk.end_page != chunk.start_page
        ):

            lines.append(
                f"Pages: {chunk.start_page}-{chunk.end_page}"
            )

        else:

            lines.append(
                f"Page: {chunk.start_page}"
            )

    # ==========================================
    # Separator
    # ==========================================

    lines.append("")

    # ==========================================
    # Actual Content
    # ==========================================

    lines.append(chunk.text.strip())

    return "\n".join(lines)