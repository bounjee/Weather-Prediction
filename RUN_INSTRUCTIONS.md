# Weather AI Project Runbook

This guide walks through preparing the backend (FastAPI), downloading data, training models, and operating the React frontend dashboard on a local workstation.

## 1. Prerequisites
- Python 3.11 (recommended) with `pip`
- Node.js 18+ and npm
- Optional: Git Bash or PowerShell on Windows

## 2. Backend Setup
1. **Create and activate a virtual environment**
   ```bash
   python -m venv .venv
   .\.venv\Scripts\activate  # Windows
   source .venv/bin/activate # Linux/macOS
   ```
2. **Install Python dependencies**
   ```bash
   pip install --upgrade pip
   pip install -r requirements.txt
   ```
3. **Populate environment variables**
   ```bash
   cp .env.example .env
   ```
   Adjust values (default city, cache path, etc.) as needed.

## 3. Data Ingestion
Fetch Meteostat hourly observations for your coordinates. Example for Istanbul:
```bash
python -m weather_ai.data.ingest --lat 41.0082 --lon 28.9784
```
- The script writes cached CSVs to `data/cache/`.
- You may see warnings when Meteostat falls back from CDN to API endpoints. As long as the final line confirms a saved CSV, the ingestion completed successfully.
- Use `--force` to refresh the cache.

## 4. Train or Retrain Models
Train the baseline RandomForest temperature model (and optional rain classifier):
```bash
python -m weather_ai.models.random_forest_train --lat 41.0082 --lon 28.9784
```
- Outputs MAE/RMSE metrics and saves artefacts in `models/`.
- Use `--force` to force fresh data ingestion, `--days` to adjust training history.

## 5. Launch the FastAPI Backend
```bash
uvicorn weather_ai.api.app:app --reload
```
The API runs at `http://localhost:8000`. Key endpoints:
- `GET /health`
- `GET /forecast?lat=…&lon=…&hours=48`
- `POST /train` with JSON body `{ "lat": 41.0082, "lon": 28.9784, "force": true }`

## 6. Frontend Setup
1. Install dependencies (after any package.json changes rerun this):
   ```bash
   cd frontend
   npm install
   ```
2. Start the Vite dev server:
   ```bash
   npm run dev
   ```
3. Visit the printed URL (default `http://localhost:5173`). Ensure the backend is running on port 8000.
4. Use the dashboard to:
   - Enter city name or coordinates.
   - Select a horizon (24/48/72h) and (optionally) force-refresh cache.
   - Visualize temperature (line chart) and rain probability (bar chart where available).
   - Trigger retraining directly from the UI.

## 7. API & UI Workflow
1. Backend ingest caches data (auto-refreshable).
2. Training script persists temperature model and optional classifier.
3. `/forecast` endpoint pulls from cache, runs iterative predictions, and returns:
   ```json
   {
     "request": { "lat": 41.0082, "lon": 28.9784, "hours": 48 },
     "model": { "name": "RandomForestRegressor", "trained_at": "…" },
     "features": [...],
     "predictions": [
       {"t": "2025-01-01T12:00:00Z", "temp": 19.3, "rain_prob": null}
     ]
   }
   ```
4. Frontend consumes this response for charts and metadata display.

## 8. Testing
Basic pytest suite:
```bash
pytest
```
Tests create synthetic data, seed model artefacts, and exercise feature generation plus `/health` and `/forecast`.

## 9. Troubleshooting
- **Meteostat warnings**: these appear when CDN files are unavailable; the client retries via API and still saves data. Use `--force` if caches look stale.
- **Tailwind utility errors**: ensure dependencies are reinstalled (`npm install`) after updating package versions.
- **Deprecation warnings**: all internal timestamps now use timezone-aware UTC (`datetime.now(datetime.timezone.utc)`), so you should not see further warnings after pulling the latest changes.
- **CORS issues**: when running frontend and backend locally, default configurations work. Adjust FastAPI middleware if serving from different origins or ports.

## 10. Suggested Daily Workflow
1. Activate `.venv` and start FastAPI.
2. Run ingestion (force) for target cities.
3. Train models.
4. Launch `npm run dev` for UI.
5. Iterate on experiments (`/forecast`, compare metrics, retrain via UI as needed).
