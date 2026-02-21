import uuid
import os
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.user import User
from app.models.analytics import RAGDocument
from app.services.rag_service import ingest_document, query_rag
from app.auth import get_current_user

router = APIRouter(prefix="/api/rag", tags=["rag"])


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    collection: str = "medical_kb",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    content = await file.read()

    # Handle PDFs
    if file.filename.endswith(".pdf"):
        try:
            import io
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(content))
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception:
            text = content.decode("utf-8", errors="ignore")
    else:
        text = content.decode("utf-8", errors="ignore")

    if not text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from document")

    chunk_count = await ingest_document(text, file.filename, collection)

    doc = RAGDocument(
        user_id=user.id,
        filename=file.filename,
        chunk_count=chunk_count,
        collection_name=collection,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    return {"filename": file.filename, "chunks": chunk_count, "collection": collection, "id": str(doc.id)}


@router.get("/documents")
async def list_documents(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(RAGDocument).where(RAGDocument.user_id == user.id).order_by(RAGDocument.created_at.desc())
    )
    docs = result.scalars().all()
    return [
        {
            "id": str(d.id),
            "filename": d.filename,
            "chunk_count": d.chunk_count,
            "collection_name": d.collection_name,
            "created_at": d.created_at.isoformat(),
        }
        for d in docs
    ]


@router.post("/query")
async def query_knowledge_base(
    payload: dict,
    user: User = Depends(get_current_user),
):
    q = payload.get("query", "")
    collection = payload.get("collection", "medical_kb")
    result = await query_rag(q, collection)
    return {"query": q, "result": result}


@router.delete("/documents/{doc_id}")
async def delete_document(doc_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    doc = await db.get(RAGDocument, doc_id)
    if not doc or doc.user_id != user.id:
        raise HTTPException(status_code=404, detail="Document not found")
    await db.delete(doc)
    await db.commit()
    return {"ok": True}
