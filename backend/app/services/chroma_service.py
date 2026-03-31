"""
VSNAP.AI — ChromaDB Vector Store Service
Singleton client for managing per-user knowledge collections.
"""
import logging
from typing import Optional
import chromadb
from chromadb.utils import embedding_functions

from app.config import settings

logger = logging.getLogger(__name__)

# ── Singleton ──────────────────────────────────────────────────
_chroma_client: Optional[chromadb.ClientAPI] = None
_embedding_fn = None


def get_chroma_client() -> chromadb.ClientAPI:
    """Return the persistent ChromaDB client (created once)."""
    global _chroma_client
    if _chroma_client is None:
        _chroma_client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIR)
        logger.info(f"ChromaDB initialized at {settings.CHROMA_PERSIST_DIR}")
    return _chroma_client


def get_embedding_function():
    """Return the sentence-transformers embedding function (created once)."""
    global _embedding_fn
    if _embedding_fn is None:
        try:
            # Try loading with default settings (may check HF for updates)
            _embedding_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
                model_name="all-MiniLM-L6-v2"
            )
            logger.info("Embedding model loaded: all-MiniLM-L6-v2")
        except Exception as e:
            logger.warning(f"Failed to load embedding model gracefully: {e}. Trying offline backup...")
            try:
                # Force local files only if Hugging Face is timing out
                _embedding_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
                    model_name="all-MiniLM-L6-v2",
                    local_files_only=True
                )
                logger.info("Embedding model loaded from LOCAL CACHE: all-MiniLM-L6-v2")
            except Exception as e2:
                logger.error(f"Critical: Could not load embedding model even from cache: {e2}")
                # We return None or let it fail downstream; 
                # RAG service has its own fallback to keyword search.
                raise e2
    return _embedding_fn


def get_user_collection(user_id: str) -> chromadb.Collection:
    """Get or create a ChromaDB collection for a specific user."""
    client = get_chroma_client()
    ef = get_embedding_function()
    collection_name = f"user_{str(user_id).replace('-', '_')}_kb"
    return client.get_or_create_collection(
        name=collection_name,
        embedding_function=ef,
        metadata={"hnsw:space": "cosine"},
    )


def add_chunks(
    user_id: str,
    documents: list[str],
    metadatas: list[dict],
    ids: list[str],
) -> None:
    """Add document chunks to the user's collection."""
    collection = get_user_collection(user_id)
    # ChromaDB has a batch limit; process in batches of 100
    batch_size = 100
    for i in range(0, len(documents), batch_size):
        collection.add(
            documents=documents[i : i + batch_size],
            metadatas=metadatas[i : i + batch_size],
            ids=ids[i : i + batch_size],
        )
    logger.info(f"Added {len(documents)} chunks for user {user_id}")


def query_chunks(
    user_id: str,
    query_text: str,
    n_results: int = 3,
) -> list[dict]:
    """Query user's collection and return relevant chunks with metadata."""
    collection = get_user_collection(user_id)

    # Check if collection has any documents
    if collection.count() == 0:
        return []

    results = collection.query(
        query_texts=[query_text],
        n_results=min(n_results, collection.count()),
    )

    chunks = []
    if results and results["documents"] and results["documents"][0]:
        for i, doc in enumerate(results["documents"][0]):
            meta = results["metadatas"][0][i] if results["metadatas"] else {}
            distance = results["distances"][0][i] if results["distances"] else 1.0
            chunks.append({
                "content": doc,
                "filename": meta.get("filename", "unknown"),
                "knowledge_item_id": meta.get("knowledge_item_id", ""),
                "chunk_index": meta.get("chunk_index", 0),
                "score": round(1 - distance, 4),  # cosine similarity
            })

    return chunks


def delete_chunks(user_id: str, knowledge_item_id: str) -> None:
    """Delete all chunks belonging to a specific knowledge item."""
    collection = get_user_collection(user_id)

    # Get all chunk IDs for this knowledge item
    results = collection.get(
        where={"knowledge_item_id": knowledge_item_id},
    )

    if results and results["ids"]:
        collection.delete(ids=results["ids"])
        logger.info(
            f"Deleted {len(results['ids'])} chunks for item {knowledge_item_id}"
        )


def delete_user_collection(user_id: str) -> None:
    """Delete the entire collection for a user."""
    client = get_chroma_client()
    collection_name = f"user_{str(user_id).replace('-', '_')}_kb"
    try:
        client.delete_collection(collection_name)
        logger.info(f"Deleted collection for user {user_id}")
    except Exception:
        pass  # Collection may not exist
