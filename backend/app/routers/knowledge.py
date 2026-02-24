from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
import uuid

from app.database import get_db
from app.models.knowledge_item import KnowledgeItem
from app.routers.auth import get_current_user
from app.models.user import User

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])

@router.post("/upload")
async def upload_knowledge(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Read file content
    content = await file.read()
    try:
        text_content = content.decode("utf-8")
    except UnicodeDecodeError:
        # If it's not a text file, we might need more advanced extraction later
        # For now, let's just support text/plain and similar
        raise HTTPException(status_code=400, detail="Only text files are supported currently.")

    if not text_content.strip():
        raise HTTPException(status_code=400, detail="File is empty.")

    # Create knowledge item
    item = KnowledgeItem(
        filename=file.filename,
        file_type=file.content_type,
        content=text_content,
        user_id=current_user.id
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)

    return {
        "id": str(item.id),
        "filename": item.filename,
        "message": "File uploaded successfully"
    }

@router.get("")
async def list_knowledge(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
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
            "created_at": item.created_at
        }
        for item in items
    ]

@router.delete("/{item_id}")
async def delete_knowledge(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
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

    await db.delete(item)
    await db.commit()

    return {"message": "Knowledge item deleted"}
