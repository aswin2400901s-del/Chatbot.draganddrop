import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.user import User
from app.models.flow import Flow
from app.schemas.flow import FlowCreate, FlowUpdate, FlowOut
from app.auth import get_current_user

router = APIRouter(prefix="/api/flows", tags=["flows"])


@router.get("", response_model=list[FlowOut])
async def list_flows(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Flow).where(Flow.user_id == user.id).order_by(Flow.updated_at.desc()))
    return result.scalars().all()


@router.post("", response_model=FlowOut)
async def create_flow(data: FlowCreate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    flow = Flow(
        user_id=user.id,
        name=data.name,
        description=data.description,
        flow_data=data.flow_data,
        template_category=data.template_category,
        thumbnail_color=data.thumbnail_color or "#0F766E",
    )
    db.add(flow)
    await db.commit()
    await db.refresh(flow)
    return flow


@router.get("/templates", response_model=list[FlowOut])
async def list_templates(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Flow).where(Flow.is_template == True))
    return result.scalars().all()


@router.get("/{flow_id}", response_model=FlowOut)
async def get_flow(flow_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    flow = await db.get(Flow, flow_id)
    if not flow or flow.user_id != user.id:
        raise HTTPException(status_code=404, detail="Flow not found")
    return flow


@router.put("/{flow_id}", response_model=FlowOut)
async def update_flow(flow_id: uuid.UUID, data: FlowUpdate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    flow = await db.get(Flow, flow_id)
    if not flow or flow.user_id != user.id:
        raise HTTPException(status_code=404, detail="Flow not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(flow, field, value)

    await db.commit()
    await db.refresh(flow)
    return flow


@router.post("/{flow_id}/publish", response_model=FlowOut)
async def publish_flow(flow_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    flow = await db.get(Flow, flow_id)
    if not flow or flow.user_id != user.id:
        raise HTTPException(status_code=404, detail="Flow not found")

    flow.is_published = True
    if not flow.publish_token:
        flow.generate_publish_token()

    await db.commit()
    await db.refresh(flow)
    return flow


@router.delete("/{flow_id}")
async def delete_flow(flow_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    flow = await db.get(Flow, flow_id)
    if not flow or flow.user_id != user.id:
        raise HTTPException(status_code=404, detail="Flow not found")
    await db.delete(flow)
    await db.commit()
    return {"ok": True}


@router.post("/{flow_id}/duplicate", response_model=FlowOut)
async def duplicate_flow(flow_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    original = await db.get(Flow, flow_id)
    if not original:
        raise HTTPException(status_code=404, detail="Flow not found")

    new_flow = Flow(
        user_id=user.id,
        name=f"{original.name} (Copy)",
        description=original.description,
        flow_data=original.flow_data,
        template_category=original.template_category,
        thumbnail_color=original.thumbnail_color,
    )
    db.add(new_flow)
    await db.commit()
    await db.refresh(new_flow)
    return new_flow
