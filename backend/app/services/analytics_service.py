import uuid
from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.analytics import Conversation

async def track_conversation(
    db: AsyncSession,
    flow_id: uuid.UUID,
    session_id: str,
    messages_count: int,
    is_complete: bool = False,
    messages: list | None = None,
):
    """
    Tracks or updates a conversation record for analytics.
    """
    result = await db.execute(
        select(Conversation).where(
            Conversation.flow_id == flow_id,
            Conversation.session_id == session_id,
        )
    )
    convo = result.scalar_one_or_none()
    
    if not convo:
        convo = Conversation(
            flow_id=flow_id,
            session_id=session_id,
            started_at=datetime.now(timezone.utc),
            messages=[],
        )
        db.add(convo)
    
    # Update message count (user message + bot responses)
    convo.messages_count = (convo.messages_count or 0) + messages_count + 1
    
    # Append messages to transcript
    if messages:
        existing = convo.messages or []
        convo.messages = existing + messages
    
    if is_complete:
        convo.completed = True
        convo.ended_at = datetime.now(timezone.utc)
    
    await db.commit()
    return convo

