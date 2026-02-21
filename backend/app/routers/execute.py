import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db, get_redis
from app.models.flow import Flow
from app.models.analytics import Conversation
from app.schemas.flow import ExecuteRequest, ExecuteResponse
from app.services.flow_engine import FlowEngine

router = APIRouter(prefix="/api/execute", tags=["execute"])


@router.post("/{flow_id}", response_model=ExecuteResponse)
async def execute_flow(
    flow_id: uuid.UUID,
    request: ExecuteRequest,
    db: AsyncSession = Depends(get_db),
    redis=Depends(get_redis),
):
    flow = await db.get(Flow, flow_id)
    if not flow:
        raise HTTPException(status_code=404, detail="Flow not found")

    engine = FlowEngine(redis, flow.flow_data)
    result = await engine.execute(
        session_id=request.session_id,
        user_message=request.user_message,
        variables=request.variables,
    )

    # Track analytics
    existing = await db.execute(
        select(Conversation).where(
            Conversation.session_id == request.session_id
        )
    )
    convo = existing.scalar_one_or_none()
    if not convo:
        convo = Conversation(
            flow_id=flow_id,
            session_id=request.session_id,
        )
        db.add(convo)

    convo.messages_count = (convo.messages_count or 0) + len(result["messages"])
    if result["is_complete"]:
        from datetime import datetime, timezone
        convo.completed = True
        convo.ended_at = datetime.now(timezone.utc)

    await db.commit()

    return ExecuteResponse(**result)


@router.post("/public/{publish_token}", response_model=ExecuteResponse)
async def execute_public_flow(
    publish_token: str,
    request: ExecuteRequest,
    db: AsyncSession = Depends(get_db),
    redis=Depends(get_redis),
):
    flow = await db.scalar(select(Flow).where(Flow.publish_token == publish_token, Flow.is_published == True))
    if not flow:
        raise HTTPException(status_code=404, detail="Published flow not found")

    engine = FlowEngine(redis, flow.flow_data)
    result = await engine.execute(
        session_id=request.session_id,
        user_message=request.user_message,
        variables=request.variables,
    )
    return ExecuteResponse(**result)
