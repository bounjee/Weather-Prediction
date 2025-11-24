import { useMemo, useState } from "react";
import type { ForecastPrediction, ForecastResponse } from "../lib/api";

type ChatMessage = { role: "user" | "assistant"; text: string };

const SUGGESTED_QUESTIONS = [
  "Bugün akşam ekim yapmak güvenli mi?",
  "Bu hafta sulama için en kuru gün hangisi?",
  "Don riski var mı, fideyi dışarı çıkarmalı mıyım?",
  "Yağış varken gübreleme yapılır mı?",
];

function formatHour(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

function findPlantingWindow(predictions: ForecastPrediction[]) {
  const slots = predictions.filter((p) => {
    const rain = p.rain_prob ?? 0;
    return rain <= 0.3 && p.temp >= 8 && p.temp <= 28;
  });
  if (slots.length === 0) return null;
  return { start: slots[0], end: slots[slots.length - 1] };
}

function buildAgriReply(question: string, forecast: ForecastResponse | null) {
  if (!forecast) {
    return "Önce konum seçip tahmini al, son 72 saatlik yağış ve sıcaklığa göre yorum yapayım.";
  }

  const preds = forecast.predictions;
  if (!preds.length) {
    return "Bu konum için veri çekemedim, yeni bir konum dene veya tazele.";
  }

  const temps = preds.map((p) => p.temp);
  const rains = preds.map((p) => (p.rain_prob ?? 0) * 100);
  const minTemp = Math.min(...temps);
  const maxTemp = Math.max(...temps);
  const maxRain = Math.max(...rains);
  const window = findPlantingWindow(preds);

  const concerns: string[] = [];
  if (maxRain >= 60) concerns.push(`Yağış ihtimali yüksek (maks %${Math.round(maxRain)}).`);
  if (minTemp < 3) concerns.push(`Don riski var (en düşük ${minTemp.toFixed(1)}°C).`);
  if (maxTemp > 34) concerns.push(`Sıcaklık ${maxTemp.toFixed(1)}°C üzerine çıkıyor, fideler strese girebilir.`);

  const isPlantingQuestion = /ekim|dikim|çim|fide/i.test(question);
  const isIrrigationQuestion = /sula|sulama/i.test(question);

  const baseLines: string[] = [];
  if (isPlantingQuestion) {
    if (concerns.length === 0) {
      baseLines.push("Ekim için hava sakin görünüyor; toprak hazırlığına başlayabilirsin.");
    } else {
      baseLines.push("Ekim kararı öncesi dikkat:");
      baseLines.push(...concerns);
    }
  } else if (isIrrigationQuestion) {
    if (maxRain > 30) {
      baseLines.push("Yakında yağış var, sulamayı yağış sonrasına bırakabilirsin.");
    } else {
      baseLines.push("Düşük yağış ihtimali, kontrollü sulama yapılabilir.");
    }
  } else {
    baseLines.push("Kısa özet:");
    if (concerns.length) baseLines.push(...concerns);
  }

  if (window) {
    baseLines.push(
      `En uygun tarla aralığı: ${formatHour(window.start.t)} - ${formatHour(window.end.t)} (yağış düşük, ısı ${window.start.temp.toFixed(
        1,
      )}°C civarı).`,
    );
  } else {
    baseLines.push("Önümüzdeki saatlerde yağış veya sıcaklık sınırda; kısa bir pencere yakalayınca planla.");
  }

  baseLines.push(
    `Genel görünüm: min ${minTemp.toFixed(1)}°C, max ${maxTemp.toFixed(1)}°C, yağış olasılığı tepe noktası %${Math.round(
      maxRain,
    )}.`,
  );

  return baseLines.join(" ");
}

interface AgriChatProps {
  forecast: ForecastResponse | null;
  locationLabel?: string | null;
}

export function AgriChat({ forecast, locationLabel }: AgriChatProps) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Tarla Copilot: Ekim ve sulama zamanlaması için hava tahminine göre hızlı tavsiye verebilirim. Sorunu yaz!",
    },
  ]);

  const locationHint = useMemo(() => {
    if (!forecast) return "Tahmin yüklenince bulunduğun tarlaya göre yanıtlar vereceğim.";
    return `Konum: ${locationLabel ?? "seçili koordinat"}. ${forecast.predictions.length} saatlik tahmine bakıyorum.`;
  }, [forecast, locationLabel]);

  const handleSend = (question?: string) => {
    const prompt = (question ?? input).trim();
    if (!prompt) return;

    const reply = buildAgriReply(prompt, forecast);
    setMessages((prev) => [...prev, { role: "user", text: prompt }, { role: "assistant", text: reply }]);
    setInput("");
  };

  return (
    <section className="rounded-2xl bg-white/90 p-6 shadow-lg ring-1 ring-emerald-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Tarla Copilot</p>
          <h3 className="text-xl font-bold text-slate-900">Chatbot</h3>
          <p className="mt-1 text-sm text-slate-600">{locationHint}</p>
        </div>
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">Beta</span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => handleSend(item)}
            className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-100"
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3 rounded-xl bg-gradient-to-b from-emerald-50 via-white to-white p-4">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex gap-3 rounded-lg p-3 ${
              message.role === "assistant"
                ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-100"
                : "bg-white text-slate-800 ring-1 ring-slate-100"
            }`}
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {message.role === "assistant" ? "Asistan" : "Çiftçi"}
            </div>
            <div className="text-sm leading-relaxed">{message.text}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <label className="text-sm font-semibold text-slate-700">Sorunu yaz</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                handleSend();
              }
            }}
            placeholder="Örn: Cuma sabahı ekim yapmak uygun mu?"
            className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
          />
          <button
            type="button"
            onClick={() => handleSend()}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            Gönder
          </button>
        </div>
      </div>
    </section>
  );
}

export default AgriChat;
