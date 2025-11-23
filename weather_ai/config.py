"""
Centralized configuration utilities for the Weather AI project.
"""
from pathlib import Path
from typing import Any, Dict

import os
from dataclasses import dataclass

from dotenv import load_dotenv

# Load environment variables from a .env file if present
load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("DATA_DIR", BASE_DIR / "data"))
MODELS_DIR = Path(os.getenv("MODELS_DIR", BASE_DIR / "models"))


@dataclass(frozen=True)
class Settings:
    """Runtime configuration values, sourced from environment variables where possible."""

    meteostat_rate_limit_per_sec: float = float(os.getenv("METEOSTAT_RATE_LIMIT_PER_SEC", 0.5))
    openweather_api_key: str | None = os.getenv("OPENWEATHER_API_KEY")
    default_lat: float = float(os.getenv("DEFAULT_LAT", 40.7128))
    default_lon: float = float(os.getenv("DEFAULT_LON", -74.0060))
    default_city: str = os.getenv("DEFAULT_CITY", "New York")
    forecast_horizon_hours: int = int(os.getenv("DEFAULT_FORECAST_HOURS", 48))
    training_history_days: int = int(os.getenv("TRAINING_HISTORY_DAYS", 365 * 2))
    data_cache_dir: Path = Path(os.getenv("DATA_CACHE_DIR", DATA_DIR / "cache"))
    rainfall_classifier_name: str = os.getenv("RAINFALL_CLASSIFIER_NAME", "rf_rain_classifier.joblib")
    temperature_model_name: str = os.getenv("TEMPERATURE_MODEL_NAME", "rf_temperature_forecaster.joblib")


settings = Settings()

# Ensure key directories exist
DATA_DIR.mkdir(parents=True, exist_ok=True)
MODELS_DIR.mkdir(parents=True, exist_ok=True)
settings.data_cache_dir.mkdir(parents=True, exist_ok=True)


def project_paths() -> Dict[str, Any]:
    """Return commonly used project paths."""
    return {
        "BASE_DIR": BASE_DIR,
        "DATA_DIR": DATA_DIR,
        "MODELS_DIR": MODELS_DIR,
        "CACHE_DIR": settings.data_cache_dir,
    }


def coord_slug(lat: float, lon: float) -> str:
    """Generate a filesystem-friendly slug for coordinate pairs."""
    lat_slug = f"{lat:.4f}".replace(".", "p").replace("-", "m")
    lon_slug = f"{lon:.4f}".replace(".", "p").replace("-", "m")
    return f"{lat_slug}_{lon_slug}"
