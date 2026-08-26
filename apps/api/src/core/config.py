from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, field_validator
import json


class Settings(BaseSettings):
    PROJECT_NAME: str = "CodeArena API"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False

    # Database
    DATABASE_URL: str = Field(
        default="postgresql+asyncpg://codearena:codearena@postgres:5432/codearena",
        description="Async PostgreSQL connection string",
    )
    DATABASE_URL_SYNC: Optional[str] = Field(
        default=None,
        description="Sync PostgreSQL connection string for Alembic migrations",
    )

    # Redis
    REDIS_URL: str = "redis://redis:6379/0"
    SUBMISSION_QUEUE_NAME: str = "codearena:submissions:queue"
    SUBMISSION_EVENT_CHANNEL_PREFIX: str = "codearena:submission_events:"

    # Authentication & Security
    JWT_SECRET: str = "super-secret-codearena-jwt-signing-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"
    COOKIE_DOMAIN: Optional[str] = None

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]

    # Seed Admin
    ADMIN_USERNAME: str = "admin"
    ADMIN_EMAIL: str = "admin@codearena.local"
    ADMIN_PASSWORD: str = "admin123456"

    # Limits & Thresholds
    MAX_SOURCE_CODE_BYTES: int = 65536  # 64 KB
    MAX_TEST_CASE_INPUT_BYTES: int = 10485760  # 10 MB
    MAX_TEST_CASE_OUTPUT_BYTES: int = 10485760  # 10 MB

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v):
        if isinstance(v, str):
            if v.startswith("[") and v.endswith("]"):
                return json.loads(v)
            return [i.strip() for i in v.split(",") if i.strip()]
        return v

    @property
    def sync_database_url(self) -> str:
        if self.DATABASE_URL_SYNC:
            return self.DATABASE_URL_SYNC
        return self.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")


settings = Settings()
