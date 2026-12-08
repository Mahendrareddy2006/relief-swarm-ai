"""Application settings loaded from environment variables."""

import os
from functools import lru_cache
from typing import List
from pydantic import BaseModel


class Settings(BaseModel):
    """Typed runtime configuration for Emergency Logistics Swarm."""

    app_name: str = "ReliefSwarm AI — Emergency Supply Chain"
    app_env: str = os.getenv("APP_ENV", "development")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    google_maps_api_key: str = os.getenv("GOOGLE_MAPS_API_KEY", "")
    firebase_project_id: str = os.getenv("FIREBASE_PROJECT_ID", "")
    jwt_secret: str = os.getenv("JWT_SECRET", "dev-only-change-in-production-secret-key")
    jwt_exp_minutes: int = int(os.getenv("JWT_EXP_MINUTES", "480"))
    database_path: str = os.getenv("DATABASE_PATH", "data/emergency_swarm.db")
    allowed_origins: str = os.getenv(
        "ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:8080"
    )
    rate_limit_per_min: int = int(os.getenv("RATE_LIMIT_PER_MIN", "120"))
    static_dir: str = os.getenv("STATIC_DIR", "")

    @property
    def cors_origins(self) -> List[str]:
        """Parse comma-separated CORS origins safely."""
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
