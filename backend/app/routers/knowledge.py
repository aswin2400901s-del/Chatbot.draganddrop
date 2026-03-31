"""
VSNAP.AI — Knowledge Base Router
Upload, list, delete knowledge items with ChromaDB vector embedding.
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
import uuid
import logging
from io import BytesIO

from app.database import get_db
from app.models.knowledge_item import KnowledgeItem
from app.routers.auth import get_current_user
from app.models.user import User

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])


def _extract_text_from_pdf(content: bytes) -> str:
    try:
        from pypdf import PdfReader
    except Exception as e:
        logger.error(f"PDF support not available: {e}")
        raise HTTPException(status_code=500, detail="PDF support is not installed.")

    reader = PdfReader(BytesIO(content))
    parts: list[str] = []
    for page in reader.pages:
        page_text = page.extract_text() or ""
        if page_text.strip():
            parts.append(page_text)
    return "\n\n".join(parts).strip()


def _embed_to_chroma(user_id: str, item_id: str, filename: str, content: str) -> int:
    """Chunk text and embed into ChromaDB. Returns number of chunks created."""
    try:
        from app.services.chunker import prepare_chunks
        from app.services.chroma_service import add_chunks

        documents, metadatas, ids = prepare_chunks(
            text=content,
            knowledge_item_id=item_id,
            filename=filename,
        )

        if documents:
            add_chunks(
                user_id=user_id,
                documents=documents,
                metadatas=metadatas,
                ids=ids,
            )
            return len(documents)
        return 0
    except Exception as e:
        logger.error(f"ChromaDB embedding failed: {e}")
        return 0


def _embed_in_background(user_id: str, item_id: str, filename: str, content: str) -> None:
    chunk_count = _embed_to_chroma(
        user_id=user_id,
        item_id=item_id,
        filename=filename,
        content=content,
    )
    logger.info(
        "Background embedding finished for item_id=%s filename=%s chunks=%s",
        item_id,
        filename,
        chunk_count,
    )


@router.post("/upload")
async def upload_knowledge(
    file: UploadFile = File(...),
    background_tasks: BackgroundTasks = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Read file content
    content = await file.read()
    filename = file.filename or ""
    is_pdf = (file.content_type == "application/pdf") or filename.lower().endswith(".pdf")

    if is_pdf:
        text_content = _extract_text_from_pdf(content)
        if not text_content:
            raise HTTPException(status_code=400, detail="PDF has no extractable text.")
    else:
        try:
            text_content = content.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(
                status_code=400, detail="Only text or PDF files are supported."
            )

    if not text_content.strip():
        raise HTTPException(status_code=400, detail="File is empty.")

    # Create knowledge item in DB
    file_type = file.content_type or "application/octet-stream"
    item = KnowledgeItem(
        filename=file.filename,
        file_type=file_type,
        content=text_content,
        user_id=current_user.id,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)

    # Queue embedding so upload response can return immediately.
    background_tasks.add_task(
        _embed_in_background,
        str(current_user.id),
        str(item.id),
        file.filename or "unnamed-file",
        text_content,
    )

    return {
        "id": str(item.id),
        "filename": item.filename,
        "chunks": None,
        "message": "File uploaded. Indexing is running in the background.",
    }


@router.get("")
async def list_knowledge(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(KnowledgeItem).where(KnowledgeItem.user_id == current_user.id)
    )
    items = result.scalars().all()

    return [
        {
            "id": str(item.id),
            "filename": item.filename,
            "file_type": item.file_type,
            "created_at": item.created_at,
        }
        for item in items
    ]


@router.delete("/{item_id}")
async def delete_knowledge(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        item_uuid = uuid.UUID(item_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid item ID")

    result = await db.execute(
        select(KnowledgeItem)
        .where(KnowledgeItem.id == item_uuid)
        .where(KnowledgeItem.user_id == current_user.id)
    )
    item = result.scalar_one_or_none()

    if not item:
        raise HTTPException(status_code=404, detail="Knowledge item not found")

    # Remove from ChromaDB first
    try:
        from app.services.chroma_service import delete_chunks

        delete_chunks(
            user_id=str(current_user.id),
            knowledge_item_id=item_id,
        )
    except Exception as e:
        logger.warning(f"ChromaDB delete failed (non-fatal): {e}")

    # Delete from DB
    await db.delete(item)
    await db.commit()

    return {"message": "Knowledge item deleted"}


@router.post("/reindex")
async def reindex_knowledge(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Re-embed all existing knowledge items into ChromaDB."""
    # Delete existing collection and recreate
    try:
        from app.services.chroma_service import delete_user_collection

        delete_user_collection(str(current_user.id))
    except Exception as e:
        logger.warning(f"Collection cleanup failed: {e}")

    # Get all knowledge items
    result = await db.execute(
        select(KnowledgeItem).where(KnowledgeItem.user_id == current_user.id)
    )
    items = result.scalars().all()

    total_chunks = 0
    for item in items:
        count = _embed_to_chroma(
            user_id=str(current_user.id),
            item_id=str(item.id),
            filename=item.filename,
            content=item.content,
        )
        total_chunks += count

    return {
        "message": f"Re-indexed {len(items)} documents into {total_chunks} chunks",
        "documents": len(items),
        "chunks": total_chunks,
    }
