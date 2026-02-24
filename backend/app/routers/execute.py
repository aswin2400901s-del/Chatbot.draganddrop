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

    engine = FlowEngine(redis, db, flow.user_id, flow.flow_data)
    result = await engine.execute(
        session_id=request.session_id,
        user_message=request.user_message,
        variables=request.variables,
    )

    # Build message log for transcript storage
    msg_log = []
    if request.user_message:
        msg_log.append({"role": "user", "content": request.user_message})
    for m in result["messages"]:
        msg_log.append({"role": m["type"], "content": m["content"]})

    # Track analytics
    from app.services.analytics_service import track_conversation
    await track_conversation(
        db=db,
        flow_id=flow_id,
        session_id=request.session_id,
        messages_count=len(result["messages"]),
        is_complete=result["is_complete"],
        messages=msg_log,
    )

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

    engine = FlowEngine(redis, db, flow.user_id, flow.flow_data)
    result = await engine.execute(
        session_id=request.session_id,
        user_message=request.user_message,
        variables=request.variables,
    )

    # Build message log
    msg_log = []
    if request.user_message:
        msg_log.append({"role": "user", "content": request.user_message})
    for m in result["messages"]:
        msg_log.append({"role": m["type"], "content": m["content"]})

    # Track analytics for public flows too
    from app.services.analytics_service import track_conversation
    await track_conversation(
        db=db,
        flow_id=flow.id,
        session_id=request.session_id,
        messages_count=len(result["messages"]),
        is_complete=result["is_complete"],
        messages=msg_log,
    )

    return ExecuteResponse(**result)
