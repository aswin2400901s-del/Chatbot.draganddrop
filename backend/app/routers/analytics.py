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

    # Conversations by day (last 7 days)
    seven_days_ago = datetime.now(timezone.utc) - timedelta(days=7)
    daily_result = await db.execute(
        select(
            func.date(Conversation.started_at).label("date"),
            func.count(Conversation.id).label("count"),
        )
        .where(and_(Conversation.flow_id.in_(flow_ids), Conversation.started_at >= seven_days_ago))
        .group_by(func.date(Conversation.started_at))
        .order_by(func.date(Conversation.started_at))
    )
    conversations_by_day = [{"date": str(r.date), "count": r.count} for r in daily_result.all()]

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
