import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db, get_redis
from app.auth import get_current_user
from app.models.flow import Flow
from app.models.user import User
from app.schemas.flow import ExecuteRequest, ExecuteResponse
from app.services.flow_engine import FlowEngine

router = APIRouter(prefix="/api/execute", tags=["execute"])


def _build_default_variables(
    session_id: str,
    user_message: str,
    is_public_flow: bool,
    current_user: User | None = None,
) -> dict:
    now_utc = datetime.now(timezone.utc)
    message = (user_message or "").strip()
    defaults = {
        "session_id": session_id,
        "user_message": message,
        "user_message_lower": message.lower(),
        "current_date": now_utc.strftime("%Y-%m-%d"),
        "current_time_utc": now_utc.strftime("%H:%M:%S"),
        "current_datetime_utc": now_utc.isoformat(),
        "current_day_name": now_utc.strftime("%A"),
        "current_unix_timestamp": int(now_utc.timestamp()),
        "is_public_flow": is_public_flow,
    }
    if current_user is not None:
        defaults["user_id"] = str(current_user.id)
        defaults["user_email"] = current_user.email
        defaults["user_full_name"] = current_user.full_name or ""
        defaults["is_superuser"] = bool(current_user.is_superuser)
    return defaults


@router.post("/{flow_id}", response_model=ExecuteResponse)
async def execute_flow(
    flow_id: uuid.UUID,
    request: ExecuteRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis=Depends(get_redis),
):
    flow = await db.get(Flow, flow_id)
    if not flow:
        raise HTTPException(status_code=404, detail="Flow not found")
    if flow.user_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Not authorized to execute this flow")

    engine = FlowEngine(redis, db, flow.user_id, flow.flow_data)
    merged_variables = _build_default_variables(
        session_id=request.session_id,
        user_message=request.user_message,
        is_public_flow=False,
        current_user=current_user,
    )
    merged_variables.update(request.variables or {})

    result = await engine.execute(
        session_id=request.session_id,
        user_message=request.user_message,
        variables=merged_variables,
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
    merged_variables = _build_default_variables(
        session_id=request.session_id,
        user_message=request.user_message,
        is_public_flow=True,
        current_user=None,
    )
    merged_variables.update(request.variables or {})

    result = await engine.execute(
        session_id=request.session_id,
        user_message=request.user_message,
        variables=merged_variables,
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
