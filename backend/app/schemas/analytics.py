import uuid
from datetime import datetime
from pydantic import BaseModel


class ConversationOut(BaseModel):
    id: uuid.UUID
    flow_id: uuid.UUID
    session_id: str
    started_at: datetime
    ended_at: datetime | None
    messages_count: int
    completed: bool

    model_config = {"from_attributes": True}


class AnalyticsSummary(BaseModel):
    total_conversations: int
    completed_conversations: int
    completion_rate: float
    avg_messages: float
    conversations_by_day: list[dict]
    top_flows: list[dict]
