import os
from pathlib import Path

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent

DEFAULT_SECRET_KEY = "dev-secret-change-me-in-production-please-32b"


def _default_media_dir() -> Path:
    # On Railway, photos go to the attached volume so they survive redeploys
    volume = os.environ.get("RAILWAY_VOLUME_MOUNT_PATH")
    return Path(volume) / "uploads" if volume else PROJECT_ROOT / "uploads"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    app_name: str = "Eco Guard API"
    debug: bool = False

    # Locally: SQLite in the project root (next to backend/ and frontend/).
    # In production: any SQLAlchemy URL, e.g. Railway's MySQL (mysql://...).
    database_url: str = f"sqlite:///{(PROJECT_ROOT / 'ecoproblems.db').as_posix()}"
    media_dir: Path = _default_media_dir()
    media_url_prefix: str = "/api/media"

    cors_origins: list[str] = ["http://localhost:3000"]

    # Auth
    secret_key: str = DEFAULT_SECRET_KEY
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7

    # Photos
    max_photos_per_point: int = 10
    max_photo_size_mb: int = 10

    # Reverse geocoding (OpenStreetMap Nominatim)
    geocoder_url: str = "https://nominatim.openstreetmap.org/reverse"
    geocoder_user_agent: str = "EcoGuard/0.1"
    geocoder_timeout_seconds: float = 5.0

    @field_validator("database_url")
    @classmethod
    def _use_pymysql(cls, value: str) -> str:
        # Railway (and most hosts) hand out mysql://...; SQLAlchemy needs the driver in the scheme
        if value.startswith("mysql://"):
            return "mysql+pymysql://" + value.removeprefix("mysql://")
        return value

    @model_validator(mode="after")
    def _require_secret_in_production(self) -> "Settings":
        if os.environ.get("RAILWAY_ENVIRONMENT") and self.secret_key == DEFAULT_SECRET_KEY:
            raise ValueError("SECRET_KEY must be set in production (Railway service variables)")
        return self


settings = Settings()
