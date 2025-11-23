"""
FastAPI application exposing weather forecast and training endpoints.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import Body, FastAPI, HTTPException, Query, status
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

from weather_ai.config import settings
from weather_ai.models.forecast_service import RandomForestForecaster, load_default_forecaster
from weather_ai.models.random_forest_train import train_model


app = FastAPI(
    title="Weather AI Forecast API",
    version="0.2.0",
    description="Machine-learning powered weather forecasts trained on Meteostat data.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TrainRequest(BaseModel):
    lat: float = Field(..., description="Latitude in decimal degrees.")
    lon: float = Field(..., description="Longitude in decimal degrees.")
    days: int | None = Field(
        None,
        ge=7,
        le=365 * 5,
        description="Optional number of days of history to train on (defaults to settings).",
    )
    force: bool = Field(False, description="Force re-download of data before training.")

    @field_validator("lat")
    def validate_lat(cls, value: float) -> float:
        if not -90 <= value <= 90:
            raise ValueError("Latitude must be between -90 and 90.")
        return value

    @field_validator("lon")
    def validate_lon(cls, value: float) -> float:
        if not -180 <= value <= 180:
            raise ValueError("Longitude must be between -180 and 180.")
        return value


class TrainResponse(BaseModel):
    model_path: str
    metrics: Dict[str, Any]
    rain_classifier_trained: bool
    trained_at: str | None


def load_forecaster() -> RandomForestForecaster:
    if not hasattr(app.state, "forecaster") or app.state.forecaster is None:
        try:
            app.state.forecaster = load_default_forecaster()
        except FileNotFoundError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
    return app.state.forecaster


@app.on_event("startup")
def startup_event() -> None:
    try:
        app.state.forecaster = load_default_forecaster()
    except FileNotFoundError:
        app.state.forecaster = None


@app.get("/health")
async def health() -> dict:
    try:
        forecaster = load_forecaster()
        metadata = forecaster.metadata()
        model_info = metadata.get("model", {})
        trained_at = model_info.get("trained_at")
    except HTTPException:
        forecaster = None
        trained_at = None

    return {
        "status": "ok",
        "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "has_model": forecaster is not None,
        "last_trained_at": trained_at,
    }


def validate_coordinates(lat: float, lon: float) -> None:
    if not -90 <= lat <= 90:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Latitude must be between -90 and 90.")
    if not -180 <= lon <= 180:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Longitude must be between -180 and 180.")


def clamp_hours(hours: int) -> int:
    if hours < 1:
        return 1
    if hours > 72:
        return 72
    return hours


@app.get("/forecast")
async def forecast(
    lat: float = Query(..., description="Latitude in decimal degrees."),
    lon: float = Query(..., description="Longitude in decimal degrees."),
    hours: int = Query(settings.forecast_horizon_hours, ge=1, le=72, description="Forecast horizon in hours (1-72)."),
    force: bool = Query(False, description="Force-refresh cached data before forecasting."),
) -> dict:
    validate_coordinates(lat, lon)
    hours = clamp_hours(hours)

    forecaster = load_forecaster()
    try:
        predictions = await run_in_threadpool(forecaster.forecast, lat, lon, hours, force_refresh=force)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    metadata = forecaster.metadata()
    model_info = metadata.get("model", {})
    model_info.setdefault("trained_at", model_info.get("trained_at"))

    return {
        "request": {"lat": lat, "lon": lon, "hours": hours, "force": force},
        "model": {"name": model_info.get("name"), "trained_at": model_info.get("trained_at")},
        "features": metadata.get("features", []),
        "feature_config": metadata.get("feature_config", {}),
        "predictions": predictions,
        "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    }


@app.post("/train", response_model=TrainResponse)
async def train(
    payload: TrainRequest = Body(..., description="Training parameters."),
) -> TrainResponse:
    days = payload.days or settings.training_history_days

    result = await run_in_threadpool(
        train_model,
        payload.lat,
        payload.lon,
        days,
        1,
        (1, 3, 6, 12, 24),
        payload.force,
        True,
    )

    # Reload the in-memory forecaster with the fresh artefacts
    try:
        app.state.forecaster = load_default_forecaster()
        metadata = app.state.forecaster.metadata().get("model", {})
        trained_at = metadata.get("trained_at")
    except FileNotFoundError:
        trained_at = None

    return TrainResponse(
        model_path=str(result["model_path"]),
        metrics=result["metrics"],
        rain_classifier_trained=result["rain_classifier_trained"],
        trained_at=trained_at,
    )
