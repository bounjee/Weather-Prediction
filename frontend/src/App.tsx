import { useMemo, useState } from "react";
import AgriChat from "./components/AgriChat";
import CropSummary from "./components/CropSummary";
import ForecastCharts from "./components/ForecastCharts";
import LocationForm from "./components/LocationForm";
import type { LocationFormValues } from "./components/LocationForm";
import { getForecast, triggerTraining } from "./lib/api";
import type { ForecastResponse } from "./lib/api";
import { CROPS, DEFAULT_CROP, type CropInfo } from "./lib/crops";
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

function formatHour(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

function findPlantingWindow(predictions: ForecastResponse["predictions"]) {
  const slots = predictions.filter((p) => {
    const rain = p.rain_prob ?? 0;
    return rain <= 0.3 && p.temp >= 8 && p.temp <= 28;
  });
  if (!slots.length) return null;
  return { start: slots[0], end: slots[slots.length - 1] };
}

function App() {
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [location, setLocation] = useState<ResolvedLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trainingStatus, setTrainingStatus] = useState<string | null>(null);
  const [training, setTraining] = useState(false);
  const [selectedCrop, setSelectedCrop] = useState<CropInfo>(DEFAULT_CROP);

  const defaultHours = 48;

  const resolvedFeatures = useMemo(() => forecast?.features ?? [], [forecast]);

  const fieldReadiness = useMemo(() => {
    if (!forecast || !forecast.predictions.length) return null;
    const temps = forecast.predictions.map((p) => p.temp);
    const rains = forecast.predictions.map((p) => p.rain_prob ?? 0);
    const minTemp = Math.min(...temps);
    const maxTemp = Math.max(...temps);
    const maxRain = Math.max(...rains);
    const avgTemp = temps.reduce((sum, t) => sum + t, 0) / temps.length;

    let status = "Dikkat";
    let summary = "Koşulları izleyin; kısa süreli hava değişimleri olabilir.";
    if (maxRain < 0.35 && minTemp > 4) {
      status = "Uygun";
      summary = "Yağış düşük, sıcaklık dengeli. Tohum yatağı hazırlığı için uygun.";
    } else if (maxRain > 0.6 || minTemp < 2) {
      status = "Bekle";
      summary = "Yüksek yağış veya don riski; işlemleri erteleyin.";
    }

    return {
      status,
      summary,
      minTemp,
      maxTemp,
      maxRain,
      avgTemp,
    };
  }, [forecast]);

  const summaryStats = useMemo(() => {
    if (!forecast || !forecast.predictions.length) return null;
    const temps = forecast.predictions.map((p) => p.temp);
    const rains = forecast.predictions.map((p) => p.rain_prob ?? 0);
    const minTemp = Math.min(...temps);
    const maxTemp = Math.max(...temps);
    const peakRain = Math.max(...rains);
    const window = findPlantingWindow(forecast.predictions);
    return { minTemp, maxTemp, peakRain, window };
  }, [forecast]);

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
          label: values.city ? `${values.city} (manuel)` : `Lat ${values.lat.toFixed(2)}, Lon ${values.lon.toFixed(2)}`,
        };
      } else if (values.city) {
        const result = await geocodeCity(values.city);
        resolved = { lat: result.lat, lon: result.lon, label: result.label };
      } else {
        throw new Error("Şehir adı veya koordinat girmeniz gerekiyor.");
      }

      if (!resolved) {
        throw new Error("Konum çözümlenemedi.");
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
      const message = err instanceof Error ? err.message : "Tahmin çekilirken beklenmeyen bir hata oluştu.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleTrain = async () => {
    if (!location) {
      setTrainingStatus("Eğitim için önce bir konum seç.");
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
        `Model güncellendi (MAE ${response.metrics.mae.toFixed(3)}, RMSE ${response.metrics.rmse.toFixed(3)})`,
      );
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : "Model eğitilirken hata oluştu.";
      setTrainingStatus(message);
    } finally {
      setTraining(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="fixed inset-x-0 top-0 z-20 bg-gradient-to-r from-emerald-700 via-emerald-600 to-lime-600 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-white/20 px-3 py-2 text-center text-xs font-semibold uppercase tracking-[0.2em] text-emerald-100">
              Tarım
            </div>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Agro Weather AI</h1>
              <p className="text-xs text-emerald-50 sm:text-sm">Ekim, sulama ve saha planını güncel tahminlerle yönet.</p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-3 text-xs font-semibold text-emerald-50 sm:text-sm">
            <a className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25" href="#location">
              Konum
            </a>
            <a className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25" href="#summary">
              Hava Özeti
            </a>
            <a className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25" href="#crops">
              Ürün & GDD
            </a>
            <a className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25" href="#charts">
              Grafikler
            </a>
            <a className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25" href="#chat">
              Chatbot
            </a>
            <span className="hidden text-[11px] font-medium text-emerald-50 sm:inline">
              Backend: <code className="rounded bg-white/15 px-2 py-1">http://localhost:8000</code>
            </span>
          </nav>
        </div>
      </header>

      <main className="flex-1 pb-12 pt-24 sm:pt-28">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <div className="space-y-6">
              <div id="location">
                <LocationForm onSubmit={handleSubmit} loading={loading} defaultHours={defaultHours} />
              </div>

              <section className="rounded-2xl bg-white p-6 shadow-md ring-1 ring-emerald-50">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Model Kontrolleri</p>
                    <h2 className="text-lg font-semibold text-slate-900">Eğitimi tazele</h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleTrain}
                    disabled={training}
                    className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {training ? "Eğitiliyor..." : "Modeli Güncelle"}
                  </button>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Seçili konum için Meteostat verisini tazeleyip RandomForest modelini yeniden eğitir. Yağış olasılığı da
                  güncellenir.
                </p>
                {trainingStatus && <p className="mt-3 text-sm font-semibold text-emerald-700">{trainingStatus}</p>}
              </section>

              {fieldReadiness && (
                <section className="rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-lime-50 p-6 shadow-md ring-1 ring-emerald-100">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Tarla Hazırlığı</p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold text-slate-900">{fieldReadiness.summary}</h2>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        fieldReadiness.status === "Uygun"
                          ? "bg-emerald-100 text-emerald-700"
                          : fieldReadiness.status === "Bekle"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {fieldReadiness.status}
                    </span>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-4 text-sm text-slate-700">
                    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-50">
                      <dt className="text-xs uppercase tracking-wide text-emerald-600">Yağış Riski (maks)</dt>
                      <dd className="text-lg font-semibold text-slate-900">
                        %{Math.round((fieldReadiness.maxRain ?? 0) * 100)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-50">
                      <dt className="text-xs uppercase tracking-wide text-emerald-600">Sıcaklık aralığı</dt>
                      <dd className="text-lg font-semibold text-slate-900">
                        {fieldReadiness.minTemp.toFixed(1)}°C - {fieldReadiness.maxTemp.toFixed(1)}°C
                      </dd>
                    </div>
                    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-50">
                      <dt className="text-xs uppercase tracking-wide text-emerald-600">Ortalama</dt>
                      <dd className="text-lg font-semibold text-slate-900">{fieldReadiness.avgTemp.toFixed(1)}°C</dd>
                    </div>
                    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-50">
                      <dt className="text-xs uppercase tracking-wide text-emerald-600">Tahmin ufku</dt>
                      <dd className="text-lg font-semibold text-slate-900">{forecast?.request.hours ?? 0} saat</dd>
                    </div>
                  </dl>
                </section>
              )}

              {forecast && (
                <section className="rounded-2xl bg-white p-6 shadow-md ring-1 ring-emerald-50">
                  <h2 className="text-lg font-semibold text-slate-900">Model Özeti</h2>
                  <dl className="mt-4 space-y-3 text-sm text-slate-700">
                    <div className="flex justify-between gap-4">
                      <dt className="font-medium text-slate-700">Konum</dt>
                      <dd className="text-right text-slate-700">
                        {location?.label ?? "-"}
                        <div className="text-xs text-slate-400">
                          {forecast.request.lat.toFixed(4)}, {forecast.request.lon.toFixed(4)}
                        </div>
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="font-medium text-slate-700">Model</dt>
                      <dd className="text-right text-slate-700">{forecast.model.name ?? "Unknown"}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="font-medium text-slate-700">Son eğitim</dt>
                      <dd className="text-right text-slate-700">{formatDateLabel(forecast.model.trained_at)}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="font-medium text-slate-700">Tahmin ufku</dt>
                      <dd className="text-right text-slate-700">{forecast.request.hours} saat</dd>
                    </div>
                  </dl>

                  {resolvedFeatures.length > 0 && (
                    <>
                      <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-emerald-600">Özellikler</h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {resolvedFeatures.map((feature) => (
                          <span
                            key={feature}
                            className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-100"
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
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">
                  {error}
                </div>
              )}

              {forecast && summaryStats && (
                <section
                  id="summary"
                  className="rounded-2xl bg-gradient-to-br from-white via-emerald-50 to-lime-50 p-6 shadow-md ring-1 ring-emerald-100"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-slate-900">Hava Özeti</h3>
                    <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                      {forecast.request.hours} saatlik görünüm
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4 text-sm text-slate-700 sm:grid-cols-4">
                    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-50">
                      <p className="text-xs uppercase tracking-wide text-emerald-600">Min sıcaklık</p>
                      <p className="text-lg font-semibold text-slate-900">{summaryStats.minTemp.toFixed(1)}°C</p>
                    </div>
                    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-50">
                      <p className="text-xs uppercase tracking-wide text-emerald-600">Max sıcaklık</p>
                      <p className="text-lg font-semibold text-slate-900">{summaryStats.maxTemp.toFixed(1)}°C</p>
                    </div>
                    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-50">
                      <p className="text-xs uppercase tracking-wide text-emerald-600">Yağış tepe noktası</p>
                      <p className="text-lg font-semibold text-slate-900">%{Math.round(summaryStats.peakRain * 100)}</p>
                    </div>
                    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-50">
                      <p className="text-xs uppercase tracking-wide text-emerald-600">Ekim penceresi</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {summaryStats.window
                          ? `${formatHour(summaryStats.window.start.t)} - ${formatHour(summaryStats.window.end.t)}`
                          : "Şu an uygun aralık yok"}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              <section id="crops">
                <CropSummary
                  forecast={forecast}
                  selected={selectedCrop}
                  onSelect={(key) => {
                    const found = CROPS.find((c) => c.key === key);
                    if (found) setSelectedCrop(found);
                  }}
                />
              </section>

              {loading && (
                <div className="rounded-2xl border border-emerald-100 bg-white p-6 text-sm text-slate-700 shadow-sm">
                  Tahmin çekiliyor...
                </div>
              )}

              {!loading && !forecast && !error && (
                <div className="rounded-2xl border border-dashed border-emerald-200 bg-white/70 p-8 text-center text-sm text-slate-600 shadow-sm">
                  Konumu seç, tahmini al ve tarla chatbotundan ekim/sulama tavsiyesi iste.
                </div>
              )}

              <div id="charts">
                {forecast && forecast.predictions.length > 0 && <ForecastCharts predictions={forecast.predictions} />}
              </div>

              {forecast && (
                <section className="rounded-2xl bg-white p-6 shadow-md ring-1 ring-emerald-50">
                  <h3 className="text-lg font-semibold text-slate-900">İstek Özeti</h3>
                  <dl className="mt-4 grid grid-cols-1 gap-4 text-sm text-slate-700 sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-500">Enlem</dt>
                      <dd className="font-semibold">{forecast.request.lat.toFixed(4)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Boylam</dt>
                      <dd className="font-semibold">{forecast.request.lon.toFixed(4)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Ufuk</dt>
                      <dd className="font-semibold">{forecast.request.hours} saat</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Üretim</dt>
                      <dd className="font-semibold">{formatDateLabel(forecast.generated_at)}</dd>
                    </div>
                  </dl>
                </section>
              )}

              <div id="chat">
                <AgriChat forecast={forecast} locationLabel={location?.label ?? null} />
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-emerald-100 bg-white/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 text-xs text-slate-500">
          <span>Agro Weather AI · FastAPI + React</span>
          <span>Veri kaynağı: Meteostat</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
