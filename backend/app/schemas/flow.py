import uuid
from datetime import datetime
from pydantic import BaseModel, Field
from typing import Any


class FlowCreate(BaseModel):
    name: str
    description: str | None = None
    flow_data: dict[str, Any] = Field(default_factory=lambda: {"nodes": [], "edges": []})
    template_category: str | None = None
    thumbnail_color: str | None = "#0F766E"


class FlowUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    flow_data: dict[str, Any] | None = None
    is_published: bool | None = None
    thumbnail_color: str | None = None


class FlowOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    description: str | None
    flow_data: dict[str, Any]
    is_published: bool
    publish_token: str | None
    template_category: str | None
    is_template: bool
    thumbnail_color: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ExecuteRequest(BaseModel):
    session_id: str
    user_message: str
    variables: dict[str, Any] = Field(default_factory=dict)


class ExecuteResponse(BaseModel):
    session_id: str
    messages: list[dict[str, Any]]
    variables: dict[str, Any]
    is_complete: bool
    current_node_id: str | None
