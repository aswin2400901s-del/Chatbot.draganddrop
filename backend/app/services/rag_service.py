"""
VSNAP.AI — RAG Service
Searches user's knowledge base using ChromaDB vector embeddings.
Falls back to keyword search if ChromaDB is unavailable.
"""
import re
import uuid
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.knowledge_item import KnowledgeItem

logger = logging.getLogger(__name__)


class RAGService:
    @staticmethod
    async def search_knowledge(
        db: AsyncSession,
        user_id: uuid.UUID,
        query: str,
        limit: int = 2,
    ) -> str:
        """
        Search the user's knowledge base for relevant context.
        Uses ChromaDB vector search (primary) with keyword fallback.
        """
        if not query or not query.strip():
            return ""

        # ── Try ChromaDB vector search first ──
        try:
            from app.services.chroma_service import query_chunks

            chunks = query_chunks(
                user_id=str(user_id),
                query_text=query,
                n_results=limit,
            )

            if chunks:
                context_parts = []
                for chunk in chunks:
                    score_pct = int(chunk["score"] * 100)
                    context_parts.append(
                        f"--- Document: {chunk['filename']} (relevance: {score_pct}%) ---\n"
                        f"{chunk['content']}"
                    )
                logger.info(
                    f"RAG: Found {len(chunks)} vector results for user {user_id}"
                )
                return "\n\n".join(context_parts)

        except Exception as e:
            logger.warning(f"ChromaDB search failed, falling back to keyword: {e}")

        # ── Fallback: keyword-based search ──
        return await RAGService._keyword_search(db, user_id, query, limit)

    @staticmethod
    async def _keyword_search(
        db: AsyncSession,
        user_id: uuid.UUID,
        query: str,
        limit: int = 3,
    ) -> str:
        """Simple keyword-based search fallback."""
        result = await db.execute(
            select(KnowledgeItem).where(KnowledgeItem.user_id == user_id)
        )
        items = result.scalars().all()

        if not items:
            return ""

        words = re.findall(r"\w+", query.lower())
        relevant_chunks = []

        for item in items:
            content_lower = item.content.lower()
            score = sum(1 for word in words if word in content_lower)

            if score > 0:
                relevant_chunks.append({
                    "content": item.content,
                    "score": score,
                    "filename": item.filename,
                })

        relevant_chunks.sort(key=lambda x: x["score"], reverse=True)
        top_chunks = relevant_chunks[:limit]

        if not top_chunks:
            return ""

        context_parts = []
        for chunk in top_chunks:
            context_parts.append(
                f"--- Document: {chunk['filename']} ---\n{chunk['content'][:2000]}"
            )

        return "\n\n".join(context_parts)
