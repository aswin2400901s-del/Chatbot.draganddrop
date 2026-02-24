from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite+aiosqlite:///./vsnap.db"
    REDIS_URL: str = "memory://"
    SECRET_KEY: str = "supersecretkey_change_in_production_min32chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    OPENAI_API_KEY: Optional[str] = None
    ENVIRONMENT: str = "development"
    CHROMA_PERSIST_DIR: str = "./chroma_db"
    UPLOAD_DIR: str = "./uploads"
    CORS_ORIGINS: str = "http://localhost:4200,http://127.0.0.1:4200,http://192.168.0.115:4200,http://localhost:3000,http://127.0.0.1:3000,http://192.168.0.115:3000,http://localhost:5173,http://127.0.0.1:5173"

    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None

    class Config:
        env_file = ("../.env", ".env")
        extra = "ignore"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",")]


settings = Settings()
