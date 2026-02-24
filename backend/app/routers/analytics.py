from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from datetime import datetime, timedelta, timezone

from app.database import get_db
from app.models.user import User
from app.models.flow import Flow
from app.models.analytics import Conversation
from app.schemas.analytics import AnalyticsSummary
from app.auth import get_current_user

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/summary", response_model=AnalyticsSummary)
async def get_analytics_summary(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    # Get user's flow IDs
    flows_result = await db.execute(select(Flow.id).where(Flow.user_id == user.id))
    flow_ids = [r[0] for r in flows_result.all()]

    if not flow_ids:
        return AnalyticsSummary(
            total_conversations=0,
            completed_conversations=0,
            completion_rate=0.0,
            avg_messages=0.0,
            conversations_by_day=[],
            top_flows=[],
        )

    # Total conversations
    total = await db.scalar(
        select(func.count(Conversation.id)).where(Conversation.flow_id.in_(flow_ids))
    ) or 0

    completed = await db.scalar(
        select(func.count(Conversation.id)).where(
            and_(Conversation.flow_id.in_(flow_ids), Conversation.completed == True)
        )
    ) or 0

    avg_msgs = await db.scalar(
        select(func.avg(Conversation.messages_count)).where(Conversation.flow_id.in_(flow_ids))
    ) or 0.0

    # Conversations by day (last 7 days, including zeros)
    today = datetime.now(timezone.utc).date()
    days_map = {(today - timedelta(days=i)): 0 for i in range(6, -1, -1)}
    
    seven_days_ago = datetime.now(timezone.utc) - timedelta(days=7)
    daily_result = await db.execute(
        select(
            func.date(Conversation.started_at).label("date"),
            func.count(Conversation.id).label("count"),
        )
        .where(and_(Conversation.flow_id.in_(flow_ids), Conversation.started_at >= seven_days_ago))
        .group_by(func.date(Conversation.started_at))
    )
    
    for r in daily_result.all():
        if r.date in days_map:
            days_map[r.date] = r.count
        elif isinstance(r.date, str):
            # Handle string dates from SQLite if necessary
            d_obj = datetime.strptime(r.date, "%Y-%m-%d").date()
            if d_obj in days_map:
                days_map[d_obj] = r.count

    conversations_by_day = [{"date": str(d), "count": count} for d, count in sorted(days_map.items())]

    # Top flows
    top_result = await db.execute(
        select(
            Conversation.flow_id,
            func.count(Conversation.id).label("count"),
        )
        .where(Conversation.flow_id.in_(flow_ids))
        .group_by(Conversation.flow_id)
        .order_by(func.count(Conversation.id).desc())
        .limit(5)
    )
    top_flows_raw = top_result.all()

    top_flows = []
    for row in top_flows_raw:
        flow = await db.get(Flow, row.flow_id)
        top_flows.append({"flow_id": str(row.flow_id), "name": flow.name if flow else "Unknown", "count": row.count})

    return AnalyticsSummary(
        total_conversations=total,
        completed_conversations=completed,
        completion_rate=round(completed / total * 100, 1) if total > 0 else 0.0,
        avg_messages=round(float(avg_msgs), 1),
        conversations_by_day=conversations_by_day,
        top_flows=top_flows,
    )


@router.get("/conversations")
async def list_conversations(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """List recent conversation logs for the user's flows."""
    flows_result = await db.execute(select(Flow.id, Flow.name).where(Flow.user_id == user.id))
    flow_rows = flows_result.all()
    flow_ids = [r[0] for r in flow_rows]
    flow_names = {r[0]: r[1] for r in flow_rows}

    if not flow_ids:
        return []

    result = await db.execute(
        select(Conversation)
        .where(Conversation.flow_id.in_(flow_ids))
        .order_by(Conversation.started_at.desc())
        .limit(100)
    )
    conversations = result.scalars().all()

    return [
        {
            "id": str(c.id),
            "flow_id": str(c.flow_id),
            "flow_name": flow_names.get(c.flow_id, "Unknown"),
            "session_id": c.session_id,
            "started_at": c.started_at.isoformat() if c.started_at else None,
            "ended_at": c.ended_at.isoformat() if c.ended_at else None,
            "messages_count": c.messages_count,
            "completed": c.completed,
            "messages": c.messages or [],
        }
        for c in conversations
    ]

