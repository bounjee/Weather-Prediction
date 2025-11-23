import importlib
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline


@pytest.fixture(scope="session", autouse=True)
def configure_test_environment(tmp_path_factory):
    """Configure isolated directories and seed artefacts for tests."""
    base_dir = tmp_path_factory.mktemp("weather_ai_tests")
    data_dir = base_dir / "data"
    models_dir = base_dir / "models"
    cache_dir = data_dir / "cache"

    for path in (data_dir, models_dir, cache_dir):
        path.mkdir(parents=True, exist_ok=True)

    os.environ["DATA_DIR"] = str(data_dir)
    os.environ["MODELS_DIR"] = str(models_dir)
    os.environ["DATA_CACHE_DIR"] = str(cache_dir)
    os.environ["DEFAULT_FORECAST_HOURS"] = "24"

    # Reload configuration-dependent modules with the test environment.
    import weather_ai.config as config_mod

    importlib.reload(config_mod)

    import weather_ai.data.features as features_mod
    import weather_ai.data.ingest as ingest_mod
    import weather_ai.models.forecast_service as forecast_service_mod
    import weather_ai.models.random_forest_train as train_mod

    importlib.reload(features_mod)
    importlib.reload(ingest_mod)
    importlib.reload(train_mod)
    importlib.reload(forecast_service_mod)

    from weather_ai.config import MODELS_DIR, coord_slug, settings
    from weather_ai.data.features import FeatureConfig, build_training_frame

    # Seed cache with synthetic hourly data covering recent history.
    lat, lon = 41.0082, 28.9784
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    start = now - timedelta(hours=240)
    times = pd.date_range(start=start, end=now, freq="H")

    temp = 18 + 4 * np.sin(np.linspace(0, 4 * np.pi, len(times)))
    prcp = (np.sin(np.linspace(0, 6 * np.pi, len(times))) > 0.7).astype(float)

    df = pd.DataFrame(
        {
            "time": times.tz_localize(None),
            "temp": temp,
            "prcp": prcp,
            "rhum": 65 + 10 * np.cos(np.linspace(0, 2 * np.pi, len(times))),
            "wspd": 10 + 2 * np.sin(np.linspace(0, 2 * np.pi, len(times))),
        }
    )

    cache_name = f"meteostat_hourly_{coord_slug(lat, lon)}_hourly.csv"
    cache_path = settings.data_cache_dir / cache_name
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(cache_path, index=False)

    feature_config = FeatureConfig()
    X, y, feature_columns, timestamps, feature_df = build_training_frame(df, config=feature_config)

    temperature_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("model", RandomForestRegressor(n_estimators=20, random_state=42)),
        ]
    )
    temperature_pipeline.fit(X, y)

    rain_labels = (feature_df.loc[X.index, "prcp"].fillna(0) > 0).astype(int)
    rain_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("model", RandomForestClassifier(n_estimators=20, random_state=42)),
        ]
    )
    rain_pipeline.fit(X, rain_labels)

    bundle = {
        "pipeline": temperature_pipeline,
        "feature_columns": feature_columns,
        "feature_config": feature_config,
        "metadata": {
            "lat": lat,
            "lon": lon,
            "trained_at": datetime.utcnow().replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z"),
            "model_name": "RandomForestRegressor",
            "lag_steps": feature_config.lag_steps,
        },
        "rain_classifier": {
            "pipeline": rain_pipeline,
            "classes": list(rain_pipeline.classes_),
        },
    }

    model_path = MODELS_DIR / settings.temperature_model_name
    joblib.dump(bundle, model_path)

    # Reload API app after artefacts are in place.
    import weather_ai.api.app as app_mod

    importlib.reload(app_mod)

    return {
        "base_dir": base_dir,
        "data_dir": data_dir,
        "models_dir": models_dir,
        "cache_dir": cache_dir,
    }


@pytest.fixture()
def client(configure_test_environment):
    from fastapi.testclient import TestClient
    from weather_ai.api.app import app

    with TestClient(app) as test_client:
        yield test_client
