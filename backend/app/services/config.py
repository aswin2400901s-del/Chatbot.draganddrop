from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # ── Database ──────────────────────────────────────────────────────────
    DATABASE_URL: str = "sqlite+aiosqlite:///./vsnap.db"

    # ── Cache ─────────────────────────────────────────────────────────────
    REDIS_URL: str = "memory://"

    # ── Auth ──────────────────────────────────────────────────────────────
    SECRET_KEY: str = "supersecretkey_change_in_production_min32chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    OLLAMA_BASE_URL: str = "http://127.0.0.1:11434"
    OLLAMA_MODEL: str = "llama3.2:3b"

    # ── AI — Groq (primary) ───────────────────────────────────────────────
    # Get your free key at: https://console.groq.com
    # Free tier: 14,400 requests/day, 500,000 tokens/day
    #
    # Available models:
    #   llama-3.3-70b-versatile   → best quality  (recommended)
    #   llama-3.1-8b-instant      → fastest / cheapest
    #   llama3-70b-8192           → older, reliable
    #   mixtral-8x7b-32768        → long context (32k tokens)
    #   gemma2-9b-it              → Google Gemma via Groq
    # GROQ_API_KEY: Optional[str] = None
    # GROQ_DEFAULT_MODEL: str = "llama-3.3-70b-versatile"

    # ── AI — OpenAI (fallback if no Groq key) ────────────────────────────
    OPENAI_API_KEY: Optional[str] = None

    # ── App ───────────────────────────────────────────────────────────────
    ENVIRONMENT: str = "development"

    # ── RAG / Knowledge Base ──────────────────────────────────────────────
    CHROMA_PERSIST_DIR: str = "./chroma_db"
    UPLOAD_DIR: str = "./uploads"

    # ── CORS ──────────────────────────────────────────────────────────────
    CORS_ORIGINS: str = (
        "http://localhost:4200,"
        "http://127.0.0.1:4200,"
        "http://192.168.0.115:4200,"
        "http://localhost:3000,"
        "http://127.0.0.1:3000,"
        "http://localhost:5173,"
        "http://127.0.0.1:5173",
        "http://192.168.0.131:4200"
    )

    # ── Google OAuth ──────────────────────────────────────────────────────
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None

    class Config:
        env_file = ("../.env", ".env")
        extra = "ignore"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",")]

    @property
    def ai_provider(self) -> str:
        """Which AI provider is active — useful for logging/debugging."""
        if self.GROQ_API_KEY:
            return f"groq/{self.GROQ_DEFAULT_MODEL}"
        if self.OPENAI_API_KEY:
            return "openai/gpt-4o-mini"
        return "mock"


settings = Settings()