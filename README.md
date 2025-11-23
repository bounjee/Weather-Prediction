# Weather AI Forecasting Platform

Machine-learning weather forecasts powered by FastAPI on the backend and a React/Tailwind dashboard on the frontend. Historical observations are sourced from public APIs (Meteostat), cached locally, and used to train a RandomForest baseline with optional rain probability classification.

## Quick Start

### Backend (FastAPI)
1. Create a Python 3.11 virtual environment:
   ```bash
   python -m venv .venv
   .\.venv\Scripts\activate  # Windows
   source .venv/bin/activate # macOS/Linux
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Copy environment defaults and adjust as needed:
   ```bash
   cp .env.example .env
   ```
4. (Optional) Warm the cache:
   ```bash
   python -m weather_ai.data.ingest --lat 41.0082 --lon 28.9784
   ```
5. Train or retrain the baseline model:
   ```bash
   python -m weather_ai.models.random_forest_train --lat 41.0082 --lon 28.9784
   ```
6. Launch the API:
   ```bash
   uvicorn weather_ai.api.app:app --reload
   ```
   The API listens on `http://localhost:8000`.

### Frontend (React + Vite)
1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Run the Vite dev server:
   ```bash
   npm run dev
   ```
3. Open the provided local URL (typically `http://localhost:5173`). Ensure the backend is running on `http://localhost:8000`.

## Key API Endpoints
- `GET /health` – service status, model availability, timestamp metadata.
- `GET /forecast?lat=..&lon=..&hours=..[&force=true]` – returns structured predictions, feature metadata, and request echo.
- `POST /train` – triggers ingestion, RandomForest temperature retraining, and optional rain classifier refresh. Accepts JSON body with `lat`, `lon`, optional `days`, and `force`.

## Frontend Highlights
- Location form accepts city names or explicit coordinates (built-in city directory with Open-Meteo lookup fallback).
- Horizon selector (24/48/72 hours) and optional “force refresh” toggle.
- Responsive charts (Recharts) for temperature and rain probability.
- Metadata panel showing model name, last trained timestamp, and active features.
- Inline action to retrain the backend model for the selected location.

## Project Structure
```
weather prediction/
├── data/                      # Cached Meteostat downloads (gitignored)
├── models/                    # Serialized joblib artefacts (gitignored)
├── frontend/                  # React + Vite + Tailwind UI
├── weather_ai/                # Python package (data pipeline, models, API)
├── requirements.txt
├── README.md
└── .env.example
```

## Configuration
- `.env` controls defaults such as `DEFAULT_CITY`, `DEFAULT_FORECAST_HOURS`, `TRAINING_HISTORY_DAYS`, and `DATA_CACHE_DIR`.
- Cache files live under `data/cache/<provider>_<lat>_<lon>_hourly.csv`.
- Model artefacts are saved to `models/` (overridable with `MODELS_DIR` env).

## Testing
Basic pytest coverage is included for feature engineering and API smoke checks:
```bash
pytest
```

## Roadmap Ideas
- Additional model families (Prophet, LSTM) for comparison endpoints.
- Automated evaluation reports and experiment tracking.
- Extended frontend visualisations (humidity, wind, comparative models).
