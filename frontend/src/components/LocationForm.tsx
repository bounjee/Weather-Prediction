import { useEffect, useMemo, useState } from "react";
import { PRESET_CITIES } from "../lib/geocode";

export interface LocationFormValues {
  city?: string;
  lat?: number;
  lon?: number;
  hours: number;
  force: boolean;
}

interface LocationFormProps {
  onSubmit: (values: LocationFormValues) => void;
  loading?: boolean;
  defaultHours: number;
}

const HOUR_OPTIONS = [24, 48, 72];
const CUSTOM_CITY_KEY = "custom";

export function LocationForm({ onSubmit, loading = false, defaultHours }: LocationFormProps) {
  const defaultCity = PRESET_CITIES[0];
  const [cityKey, setCityKey] = useState<string>(defaultCity?.key ?? CUSTOM_CITY_KEY);
  const [lat, setLat] = useState<string>(defaultCity ? defaultCity.lat.toFixed(4) : "");
  const [lon, setLon] = useState<string>(defaultCity ? defaultCity.lon.toFixed(4) : "");
  const [hours, setHours] = useState<number>(defaultHours);
  const [force, setForce] = useState<boolean>(false);

  const selectedCity = useMemo(() => PRESET_CITIES.find((item) => item.key === cityKey), [cityKey]);

  useEffect(() => {
    if (selectedCity) {
      setLat(selectedCity.lat.toFixed(4));
      setLon(selectedCity.lon.toFixed(4));
    } else if (cityKey === CUSTOM_CITY_KEY) {
      setLat("");
      setLon("");
    }
  }, [selectedCity, cityKey]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsedLat = lat ? Number.parseFloat(lat) : undefined;
    const parsedLon = lon ? Number.parseFloat(lon) : undefined;
    const safeLat = parsedLat !== undefined && Number.isFinite(parsedLat) ? parsedLat : undefined;
    const safeLon = parsedLon !== undefined && Number.isFinite(parsedLon) ? parsedLon : undefined;

    onSubmit({
      city: selectedCity?.label,
      lat: safeLat,
      lon: safeLon,
      hours,
      force,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Konum seç</h2>
        <p className="mt-1 text-sm text-slate-500">
          İstanbul, Gaziantep veya Ankara için hazır; gerekirse koordinatı elle gir. Tarla tahmini bu noktaya göre
          hesaplanır.
        </p>
      </div>

      <div className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          City
          <select
            value={cityKey}
            onChange={(event) => setCityKey(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
            disabled={loading}
          >
            {PRESET_CITIES.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
            <option value={CUSTOM_CITY_KEY}>Custom (manual coordinates)</option>
          </select>
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Latitude
            <input
              type="number"
              step="0.0001"
              placeholder="41.0082"
              value={lat}
              onChange={(event) => setLat(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
              disabled={loading}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Longitude
            <input
              type="number"
              step="0.0001"
              placeholder="28.9784"
              value={lon}
              onChange={(event) => setLon(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
              disabled={loading}
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Horizon
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
            value={hours}
            onChange={(event) => setHours(Number.parseInt(event.target.value, 10))}
            disabled={loading}
          >
            {HOUR_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} hours
              </option>
            ))}
          </select>
        </label>
        <label className="mt-6 flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            checked={force}
            onChange={(event) => setForce(event.target.checked)}
            disabled={loading}
          />
          Force fresh data pull
        </label>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Fetching forecast..." : "Get Forecast"}
      </button>
    </form>
  );
}

export default LocationForm;
