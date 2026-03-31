"""
VSNAP.AI — Text Chunking Utility
Splits documents into overlapping chunks for vector embedding.
"""


def chunk_text(
    text: str,
    chunk_size: int = 500,
    overlap: int = 50,
) -> list[str]:
    """
    Split text into chunks of approximately `chunk_size` characters
    with `overlap` characters of overlap between consecutive chunks.

    Tries to break on sentence boundaries (., !, ?) when possible.
    """
    if not text or not text.strip():
        return []

    text = text.strip()

    # If text is shorter than chunk_size, return as a single chunk
    if len(text) <= chunk_size:
        return [text]

    chunks = []
    start = 0

    while start < len(text):
        end = start + chunk_size

        if end >= len(text):
            # Last chunk — take the rest
            chunks.append(text[start:].strip())
            break

        # Try to find a sentence boundary near the end of the chunk
        # Look backwards from `end` for a period, exclamation, or question mark
        best_break = -1
        search_start = max(start + chunk_size // 2, start)  # Don't break too early
        for i in range(end, search_start, -1):
            if text[i] in ".!?\n":
                best_break = i + 1
                break

        if best_break > start:
            chunk = text[start:best_break].strip()
            start = best_break - overlap
        else:
            # No sentence boundary found — break at word boundary
            space_pos = text.rfind(" ", start + chunk_size // 2, end)
            if space_pos > start:
                chunk = text[start:space_pos].strip()
                start = space_pos - overlap
            else:
                # Hard break
                chunk = text[start:end].strip()
                start = end - overlap

        if chunk:
            chunks.append(chunk)

    return chunks


def prepare_chunks(
    text: str,
    knowledge_item_id: str,
    filename: str,
    chunk_size: int = 500,
    overlap: int = 50,
) -> tuple[list[str], list[dict], list[str]]:
    """
    Chunk text and prepare documents, metadatas, and IDs for ChromaDB.

    Returns:
        (documents, metadatas, ids) — ready to pass to chroma_service.add_chunks()
    """
    raw_chunks = chunk_text(text, chunk_size, overlap)

    documents = []
    metadatas = []
    ids = []

    for i, chunk in enumerate(raw_chunks):
        documents.append(chunk)
        metadatas.append({
            "filename": filename,
            "knowledge_item_id": knowledge_item_id,
            "chunk_index": i,
        })
        ids.append(f"{knowledge_item_id}_chunk_{i}")

    return documents, metadatas, ids
