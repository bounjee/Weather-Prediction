import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

export interface ForecastPrediction {
  t: string;
  temp: number;
  rain_prob: number | null;
}

export interface ForecastResponse {
  request: { lat: number; lon: number; hours: number; force?: boolean };
  model: { name: string | null | undefined; trained_at: string | null | undefined };
  features: string[];
  feature_config: Record<string, unknown>;
  predictions: ForecastPrediction[];
  generated_at: string;
}

export interface TrainResponse {
  model_path: string;
  metrics: { mae: number; rmse: number; [key: string]: unknown };
  rain_classifier_trained: boolean;
  trained_at: string | null;
}

export interface ForecastRequest {
  lat: number;
  lon: number;
  hours: number;
  force?: boolean;
}

export interface TrainRequest {
  lat: number;
  lon: number;
  days?: number;
  force?: boolean;
}

export async function getForecast(params: ForecastRequest): Promise<ForecastResponse> {
  const response = await client.get<ForecastResponse>("/forecast", { params });
  return response.data;
}

export async function triggerTraining(payload: TrainRequest): Promise<TrainResponse> {
  const response = await client.post<TrainResponse>("/train", payload);
  return response.data;
}
