export interface GeocodeResult {
  lat: number;
  lon: number;
  label: string;
  key: string;
}

export const PRESET_CITIES: GeocodeResult[] = [
  { key: "istanbul", label: "Istanbul", lat: 41.0082, lon: 28.9784 },
  { key: "gaziantep", label: "Gaziantep", lat: 37.0662, lon: 37.3833 },
  { key: "ankara", label: "Ankara", lat: 39.9334, lon: 32.8597 },
];

const CITY_DIRECTORY: Record<string, GeocodeResult> = PRESET_CITIES.reduce<Record<string, GeocodeResult>>(
  (acc, city) => {
    acc[city.key] = city;
    acc[city.label.toLowerCase()] = city;
    return acc;AudioParamMap
  },
  {},
);

export async function geocodeCity(city: string): Promise<GeocodeResult> {
  const normalized = city.trim().toLowerCase();
  if (!normalized) {
    throw new Error("City name cannot be empty.");
  }

  const match = CITY_DIRECTORY[normalized];
  if (!match) {
    throw new Error("Only Istanbul, Gaziantep, or Ankara are supported.");
  }

  return match;
}
