import uuid
import secrets
from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, Text, text, ForeignKey, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import JSON
from app.database import Base


class Flow(Base):
    __tablename__ = "flows"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    flow_data: Mapped[dict] = mapped_column(JSON, nullable=False, default=lambda: {"nodes": [], "edges": []})
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)
    publish_token: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    template_category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    is_template: Mapped[bool] = mapped_column(Boolean, default=False)
    thumbnail_color: Mapped[str | None] = mapped_column(String(20), nullable=True, default="#0F766E")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("CURRENT_TIMESTAMP"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("CURRENT_TIMESTAMP"))

    user: Mapped["User"] = relationship("User", back_populates="flows")
    conversations: Mapped[list["Conversation"]] = relationship("Conversation", back_populates="flow", cascade="all, delete-orphan")

    def generate_publish_token(self) -> str:
        self.publish_token = secrets.token_urlsafe(32)
        return self.publish_token
