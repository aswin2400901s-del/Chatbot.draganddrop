from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid
import re

from app.models.knowledge_item import KnowledgeItem

class RAGService:
    @staticmethod
    async def search_knowledge(db: AsyncSession, user_id: uuid.UUID, query: str, limit: int = 3) -> str:
        """
        Simple keyword-based search for relevant knowledge chunks.
        In a production app, this would use vector embeddings (e.g. ChromaDB/Pinecone).
        """
        if not query or not query.strip():
            return ""

        # Get all knowledge items for the user
        result = await db.execute(
            select(KnowledgeItem).where(KnowledgeItem.user_id == user_id)
        )
        items = result.scalars().all()

        if not items:
            return ""

        # Simple keyword matching
        words = re.findall(r'\w+', query.lower())
        relevant_chunks = []

        for item in items:
            # We treat the whole document as a chunk for now (simple implementation)
            content_lower = item.content.lower()
            score = 0
            for word in words:
                if word in content_lower:
                    score += 1
            
            if score > 0:
                relevant_chunks.append({
                    "content": item.content,
                    "score": score,
                    "filename": item.filename
                })

        # Sort by score and limit
        relevant_chunks.sort(key=lambda x: x["score"], reverse=True)
        top_chunks = relevant_chunks[:limit]

        if not top_chunks:
            return ""

        # Format context string
        context_parts = []
        for chunk in top_chunks:
            context_parts.append(f"--- Document: {chunk['filename']} ---\n{chunk['content'][:2000]}")
            
        return "\n\n".join(context_parts)
