import { useMemo, useState } from "react";
import ForecastCharts from "./components/ForecastCharts";
import LocationForm from "./components/LocationForm";
import type { LocationFormValues } from "./components/LocationForm";
import { getForecast, triggerTraining } from "./lib/api";
import type { ForecastResponse } from "./lib/api";
import { geocodeCity } from "./lib/geocode";

type ResolvedLocation = { lat: number; lon: number; label: string };

function formatDateLabel(iso?: string | null) {
  if (!iso) return "N/A";
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function App() {
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [location, setLocation] = useState<ResolvedLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trainingStatus, setTrainingStatus] = useState<string | null>(null);
  const [training, setTraining] = useState(false);

  const defaultHours = 48;

  const resolvedFeatures = useMemo(() => forecast?.features ?? [], [forecast]);

  const handleSubmit = async (values: LocationFormValues) => {
    setError(null);
    setTrainingStatus(null);
    setLoading(true);

    try {
      let resolved: ResolvedLocation | null = null;
      if (values.lat != null && values.lon != null) {
        resolved = {
          lat: values.lat,
          lon: values.lon,
          label: values.city ? `${values.city} (manual)` : `Lat ${values.lat.toFixed(2)}, Lon ${values.lon.toFixed(2)}`,
        };
      } else if (values.city) {
        const result = await geocodeCity(values.city);
        resolved = { lat: result.lat, lon: result.lon, label: result.label };
      } else {
        throw new Error("Provide either a city name or both latitude and longitude.");
      }

      if (!resolved) {
        throw new Error("Could not resolve location.");
      }

      const data = await getForecast({
        lat: resolved.lat,
        lon: resolved.lon,
        hours: values.hours,
        force: values.force,
      });

      setForecast(data);
      setLocation(resolved);
    } catch (err) {
      console.error(err);
      setForecast(null);
      const message = err instanceof Error ? err.message : "Unexpected error while fetching forecast.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleTrain = async () => {
    if (!location) {
      setTrainingStatus("Select a location before training.");
      return;
    }
    setTrainingStatus(null);
    setTraining(true);
    try {
      const response = await triggerTraining({
        lat: location.lat,
        lon: location.lon,
        force: true,
      });
      setTrainingStatus(
        `Model retrained (MAE ${response.metrics.mae.toFixed(3)}, RMSE ${response.metrics.rmse.toFixed(3)})`,
      );
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : "Error retraining the model.";
      setTrainingStatus(message);
    } finally {
      setTraining(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Weather AI Forecaster</h1>
            <p className="text-sm text-slate-500">
              Enter a city or coordinates to generate 1-3 day machine learning predictions.
            </p>
          </div>
          <div className="text-xs text-slate-400">
            Backend: <code className="rounded bg-slate-100 px-1 py-0.5">http://localhost:8000</code>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[360px_1fr]">
          <div className="space-y-6">
            <LocationForm onSubmit={handleSubmit} loading={loading} defaultHours={defaultHours} />

            <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-slate-900">Model Controls</h2>
                <button
                  type="button"
                  onClick={handleTrain}
                  disabled={training}
                  className="inline-flex items-center gap-2 rounded-lg border border-primary-600 px-3 py-1.5 text-sm font-medium text-primary-600 transition hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {training ? "Training..." : "Retrain Model"}
                </button>
              </div>
              <p className="mt-2 text-sm text-slate-500">
                Retrains the RandomForest model for the current location using the latest Meteostat data.
              </p>
              {trainingStatus && <p className="mt-3 text-sm font-semibold text-slate-700">{trainingStatus}</p>}
            </section>

            {forecast && (
              <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                <h2 className="text-lg font-semibold text-slate-900">Model Metadata</h2>
                <dl className="mt-4 space-y-3 text-sm text-slate-600">
                  <div className="flex justify-between gap-4">
                    <dt className="font-medium text-slate-700">Location</dt>
                    <dd className="text-right text-slate-600">
                      {location?.label ?? "—"}
                      <div className="text-xs text-slate-400">
                        {forecast.request.lat.toFixed(4)}, {forecast.request.lon.toFixed(4)}
                      </div>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="font-medium text-slate-700">Model</dt>
                    <dd className="text-right text-slate-600">{forecast.model.name ?? "Unknown"}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="font-medium text-slate-700">Last trained</dt>
                    <dd className="text-right text-slate-600">{formatDateLabel(forecast.model.trained_at)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="font-medium text-slate-700">Forecast horizon</dt>
                    <dd className="text-right text-slate-600">{forecast.request.hours} hours</dd>
                  </div>
                </dl>

                {resolvedFeatures.length > 0 && (
                  <>
                    <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Features</h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {resolvedFeatures.map((feature) => (
                        <span
                          key={feature}
                          className="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-600"
                        >
                          {feature}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}
          </div>

          <div className="space-y-6">
            {error && (
              <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700 shadow-sm">
                {error}
              </div>
            )}

            {loading && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
                Fetching forecast...
              </div>
            )}

            {!loading && !forecast && !error && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                Submit a location to visualize predictions.
              </div>
            )}

            {forecast && forecast.predictions.length > 0 && <ForecastCharts predictions={forecast.predictions} />}

            {forecast && (
              <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                <h3 className="text-lg font-semibold text-slate-900">Request Echo</h3>
                <dl className="mt-4 grid grid-cols-1 gap-4 text-sm text-slate-600 sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Latitude</dt>
                    <dd className="font-medium">{forecast.request.lat.toFixed(4)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Longitude</dt>
                    <dd className="font-medium">{forecast.request.lon.toFixed(4)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Horizon</dt>
                    <dd className="font-medium">{forecast.request.hours} hours</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Generated</dt>
                    <dd className="font-medium">{formatDateLabel(forecast.generated_at)}</dd>
                  </div>
                </dl>
              </section>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 text-xs text-slate-500">
          <span>Weather AI MVP · FastAPI + React</span>
          <span>Data source: Meteostat</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
