import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipProps } from "recharts";
import type { ForecastPrediction } from "../lib/api";

interface ForecastChartsProps {
  predictions: ForecastPrediction[];
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ForecastCharts({ predictions }: ForecastChartsProps) {
  const chartData = predictions.map((item) => ({
    ...item,
    timeLabel: formatTimestamp(item.t),
    rainPercent: item.rain_prob != null ? Math.round(item.rain_prob * 100) : null,
  }));

  const hasRainProb = chartData.some((entry) => entry.rainPercent != null);

  const formatTempTooltip: TooltipProps<number, string>["formatter"] = (value, name) => {
    const numeric = typeof value === "number" ? value : Number(value);
    const formatted = Number.isFinite(numeric) ? numeric.toFixed(1) : "0.0";
    const label = name === "temp" ? "Temperature" : name;
    return [`${formatted} deg C`, label ?? ""];
  };

  const formatRainTooltip: TooltipProps<number, string>["formatter"] = (value) => {
    const numeric = typeof value === "number" ? value : Number(value);
    const percent = Number.isFinite(numeric) ? Math.round(numeric) : 0;
    return [`${percent}%`, "Rain probability"];
  };

  return (
    <div className="space-y-8">
      <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-semibold text-slate-900">Sıcaklık görünümü</h3>
          <p className="text-sm text-slate-500">Saatlik tahmin</p>
        </div>
        <div className="mt-4 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="timeLabel" tick={{ fontSize: 12 }} angle={-20} textAnchor="end" height={60} />
              <YAxis
                yAxisId="temperature"
                label={{ value: "deg C", angle: -90, position: "insideLeft", fill: "#475569" }}
                tick={{ fontSize: 12 }}
                stroke="#475569"
              />
              <Tooltip formatter={formatTempTooltip} labelFormatter={(label) => label} />
              <Legend />
              <Line
                type="monotone"
                dataKey="temp"
                name="Temperature"
                stroke="#2f9e44"
                strokeWidth={2}
                dot={false}
                yAxisId="temperature"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {hasRainProb && (
        <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-semibold text-slate-900">Yağış olasılığı</h3>
            <p className="text-sm text-slate-500">Önümüzdeki {predictions.length} saat</p>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 12 }} angle={-20} textAnchor="end" height={60} />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(value) => `${value}%`}
                  label={{ value: "%", angle: -90, position: "insideLeft", fill: "#475569" }}
                  tick={{ fontSize: 12 }}
                  stroke="#475569"
                />
                <Tooltip formatter={formatRainTooltip} labelFormatter={(label) => label} />
                <Bar dataKey="rainPercent" name="Rain probability" fill="#2dd4bf" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
}

export default ForecastCharts;
