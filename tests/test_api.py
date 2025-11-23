from fastapi.testclient import TestClient


def test_health_endpoint(client: TestClient):
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert "has_model" in payload
    assert "timestamp" in payload


def test_forecast_endpoint_shape(client: TestClient):
    params = {"lat": 41.0082, "lon": 28.9784, "hours": 24}
    response = client.get("/forecast", params=params)
    assert response.status_code == 200
    payload = response.json()

    assert payload["request"]["lat"] == params["lat"]
    assert payload["request"]["lon"] == params["lon"]
    assert payload["request"]["hours"] == params["hours"]
    assert len(payload["predictions"]) == params["hours"]
    assert {"name", "trained_at"} <= set(payload["model"].keys())

    first_prediction = payload["predictions"][0]
    assert {"t", "temp", "rain_prob"} <= set(first_prediction.keys())
