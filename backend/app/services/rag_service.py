import os
import asyncio
from typing import Optional
from app.config import settings
import logging

logger = logging.getLogger(__name__)

_chroma_client = None
_embedding_function = None


def _get_chroma():
    global _chroma_client, _embedding_function
    if _chroma_client is None:
        try:
            import chromadb
            from chromadb.config import Settings as ChromaSettings

            _chroma_client = chromadb.PersistentClient(
                path=settings.CHROMA_PERSIST_DIR,
                settings=ChromaSettings(anonymized_telemetry=False),
            )

            if settings.OPENAI_API_KEY:
                from chromadb.utils.embedding_functions import OpenAIEmbeddingFunction
                _embedding_function = OpenAIEmbeddingFunction(
                    api_key=settings.OPENAI_API_KEY,
                    model_name="text-embedding-3-small",
                )
            else:
                from chromadb.utils.embedding_functions import DefaultEmbeddingFunction
                _embedding_function = DefaultEmbeddingFunction()
        except Exception as e:
            logger.error(f"ChromaDB init error: {e}")
            return None, None
    return _chroma_client, _embedding_function


async def query_rag(query: str, collection_name: str = "general_kb", n_results: int = 3) -> str:
    """Query the RAG knowledge base."""
    client, ef = _get_chroma()
    if client is None:
        return ""

    try:
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(None, lambda: _sync_query(client, ef, query, collection_name, n_results))
        return result
    except Exception as e:
        logger.error(f"RAG query error: {e}")
        return ""


def _sync_query(client, ef, query: str, collection_name: str, n_results: int) -> str:
    try:
        collection = client.get_or_create_collection(name=collection_name, embedding_function=ef)
        results = collection.query(query_texts=[query], n_results=min(n_results, collection.count() or 1))
        docs = results.get("documents", [[]])[0]
        if not docs:
            return ""
        return "\n\n---\n\n".join(docs[:n_results])
    except Exception as e:
        logger.error(f"Chroma query error: {e}")
        return ""


async def ingest_document(text: str, filename: str, collection_name: str = "general_kb") -> int:
    """Chunk and ingest a document into ChromaDB."""
    client, ef = _get_chroma()
    if client is None:
        return 0

    # Simple chunking
    chunks = _chunk_text(text, chunk_size=500, overlap=50)
    if not chunks:
        return 0

    loop = asyncio.get_event_loop()
    count = await loop.run_in_executor(
        None,
        lambda: _sync_ingest(client, ef, chunks, filename, collection_name),
    )
    return count


def _sync_ingest(client, ef, chunks: list[str], filename: str, collection_name: str) -> int:
    try:
        collection = client.get_or_create_collection(name=collection_name, embedding_function=ef)
        ids = [f"{filename}_{i}" for i in range(len(chunks))]
        metadatas = [{"source": filename, "chunk": i} for i in range(len(chunks))]

        # Delete existing chunks from this file
        try:
            existing = collection.get(where={"source": filename})
            if existing["ids"]:
                collection.delete(ids=existing["ids"])
        except Exception:
            pass

        collection.add(documents=chunks, ids=ids, metadatas=metadatas)
        return len(chunks)
    except Exception as e:
        logger.error(f"Chroma ingest error: {e}")
        return 0


def _chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
    """Simple sliding window chunker."""
    words = text.split()
    chunks = []
    i = 0
    while i < len(words):
        chunk = " ".join(words[i : i + chunk_size])
        chunks.append(chunk)
        i += chunk_size - overlap
    return [c for c in chunks if len(c.strip()) > 50]


async def seed_general_kb():
    """Load pre-built general knowledge base into ChromaDB."""
    seeds_dir = os.path.join(os.path.dirname(__file__), "..", "seeds", "general_kb")
    if not os.path.exists(seeds_dir):
        logger.warning(f"General KB seed dir not found: {seeds_dir}")
        return

    for fname in os.listdir(seeds_dir):
        if fname.endswith(".txt"):
            fpath = os.path.join(seeds_dir, fname)
            with open(fpath, "r") as f:
                text = f.read()
            count = await ingest_document(text, fname, "general_kb")
            logger.info(f"Seeded {fname}: {count} chunks")
