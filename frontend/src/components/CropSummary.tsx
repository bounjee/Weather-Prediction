import { useMemo } from "react";
import type { ForecastResponse } from "../lib/api";
import { CROPS, type CropInfo } from "../lib/crops";

interface CropSummaryProps {
  forecast: ForecastResponse | null;
  selected: CropInfo;
  onSelect: (key: CropInfo["key"]) => void;
}

function calcGdd(forecast: ForecastResponse | null, crop: CropInfo) {
  if (!forecast) return null;
  const rows = forecast.predictions;
  if (!rows.length) return null;

  const values = rows.map((p) => {
    // simple single-hour GDD using hourly temp
    const avg = p.temp;
    const clipped = Math.min(Math.max(avg, crop.baseTemp), crop.upperTemp);
    return Math.max(clipped - crop.baseTemp, 0);
  });

  const total = values.reduce((sum, v) => sum + v, 0);
  return { total, perHour: values };
}

export function CropSummary({ forecast, selected, onSelect }: CropSummaryProps) {
  const gdd = useMemo(() => calcGdd(forecast, selected), [forecast, selected]);
  const progress = gdd ? Math.min(Math.round((gdd.total / selected.gddTarget) * 100), 200) : 0;

  return (
    <section className="rounded-2xl bg-white p-6 shadow-md ring-1 ring-emerald-50">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Ürün seçimi</p>
          <h3 className="text-lg font-semibold text-slate-900">GDD özeti</h3>
        </div>
        <select
          value={selected.key}
          onChange={(e) => onSelect(e.target.value as CropInfo["key"])}
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
        >
          {CROPS.map((crop) => (
            <option key={crop.key} value={crop.key}>
              {crop.name}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-2 text-sm text-slate-600">
        Saatlik sıcaklıklardan basit derece-gün (GDD) hesabı. Hedef: {selected.gddTarget} GDD (erken vejetatif).
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-100">
          <p className="text-xs uppercase tracking-wide text-emerald-700">Toplam GDD (ufuk)</p>
          <p className="text-2xl font-bold text-emerald-800">{gdd ? gdd.total.toFixed(1) : "—"}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-emerald-100">
          <p className="text-xs uppercase tracking-wide text-emerald-700">Hedefe ilerleme</p>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-2 w-full rounded-full bg-emerald-50">
              <div
                className="h-2 rounded-full bg-emerald-600"
                style={{ width: `${Math.min(progress, 100)}%` }}
                aria-label="GDD progress"
              />
            </div>
            <span className="text-sm font-semibold text-slate-900">%{progress}</span>
          </div>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-emerald-100">
          <p className="text-xs uppercase tracking-wide text-emerald-700">Beklenen pencere</p>
          <p className="text-sm font-semibold text-slate-900">
            {forecast ? `${forecast.request.hours} saatlik ufukta` : "Önce konum seç"}
          </p>
        </div>
      </div>
      <ul className="mt-4 text-sm text-slate-700">
        <li>
          Baz sıcaklık: <strong>{selected.baseTemp}°C</strong>, tavan: <strong>{selected.upperTemp}°C</strong>.
        </li>
        <li>Bu hızlı GDD, saatlik ortalamalarla hesaplanır; toprak sıcaklığı ve günlük ortalamalar yok sayılır.</li>
      </ul>
    </section>
  );
}

export default CropSummary;
