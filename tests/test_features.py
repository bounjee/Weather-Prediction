from datetime import datetime, timedelta

import pandas as pd

from weather_ai.data.features import FeatureConfig, build_training_frame


def test_build_training_frame_produces_clean_features():
    start = datetime.utcnow() - timedelta(hours=120)
    times = pd.date_range(start=start, periods=200, freq="H")
    df = pd.DataFrame(
        {
            "time": times,
            "temp": 10 + (times.hour % 24),
            "prcp": [0.0] * len(times),
        }
    )

    config = FeatureConfig(target_horizon=1, lag_steps=(1, 3, 6))
    X, y, feature_columns, timestamps, _ = build_training_frame(df, config=config)

    assert not X.isna().any().any()
    assert len(X) == len(y) == len(timestamps)
    assert set(feature_columns).issuperset({"temp_lag_1", "hour_sin", "hour_cos"})
