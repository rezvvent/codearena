import os
from pydantic_settings import BaseSettings, SettingsConfigDict


class JudgeSettings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://codearena:codearena@postgres:5432/codearena"
    REDIS_URL: str = "redis://redis:6379/0"
    SUBMISSION_QUEUE_NAME: str = "codearena:submissions:queue"
    SUBMISSION_EVENT_CHANNEL_PREFIX: str = "codearena:submission_events:"

    SANDBOX_BASE_DIR: str = "/tmp/codearena_sandbox"
    MAX_OUTPUT_BYTES: int = 5242880  # 5 MB
    MAX_COMPILE_TIME_S: float = 10.0
    DEFAULT_TIME_LIMIT_MS: int = 1000
    DEFAULT_MEMORY_LIMIT_MB: int = 256

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = JudgeSettings()
