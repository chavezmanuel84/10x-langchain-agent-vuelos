import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { getEnv } from "../../config/env.js";

interface FlightOption {
  airline: string;
  price: number | null;
  duration: string;
  stops: number | null;
}

interface SearchFlightsResult {
  origin: string;
  destination: string;
  dateUsed: string;
  currency: string;
  bestPrice: number | null;
  options: FlightOption[];
  source: "serpapi";
  notes?: string;
}

interface SerpResponse {
  best_flights?: Array<Record<string, unknown>>;
  other_flights?: Array<Record<string, unknown>>;
  flights?: Array<Record<string, unknown>>;
  destinations?: Array<Record<string, unknown>>;
}

const metroCodeMap: Record<string, string> = {
  TYO: "NRT,HND",
  NYC: "JFK,LGA,EWR",
};

function toIsoDateIn14Days(): string {
  const date = new Date();
  date.setDate(date.getDate() + 14);
  return date.toISOString().slice(0, 10);
}

function parsePrice(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const match = value.replace(",", "").match(/\d+(\.\d+)?/);
    if (!match) {
      return null;
    }
    return Number(match[0]);
  }
  return null;
}

function parseDuration(value: unknown): string {
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }
  return "No disponible";
}

function parseStops(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const lower = value.toLowerCase();
    if (lower.includes("nonstop") || lower.includes("directo")) {
      return 0;
    }
    const match = lower.match(/\d+/);
    if (match) {
      return Number(match[0]);
    }
  }
  return null;
}

function getAirlineFromFlights(item: Record<string, unknown>): string {
  const flights = item.flights;
  if (Array.isArray(flights) && flights.length > 0) {
    const first = flights[0];
    if (first && typeof first === "object") {
      const airline = (first as Record<string, unknown>).airline;
      if (typeof airline === "string" && airline.trim().length > 0) {
        return airline;
      }
    }
  }
  return "No disponible";
}

function normalizeDirectOptions(payload: SerpResponse): FlightOption[] {
  const candidates = [
    ...(payload.best_flights ?? []),
    ...(payload.other_flights ?? []),
    ...(payload.flights ?? []),
  ];

  return candidates.slice(0, 3).map((item) => {
    const record = item as Record<string, unknown>;
    return {
      airline: getAirlineFromFlights(record),
      price: parsePrice(record.price),
      duration: parseDuration(record.total_duration ?? record.duration),
      stops: parseStops(record.layovers ? (record.layovers as unknown[]).length : record.stops),
    };
  });
}

function normalizeExploreOptions(payload: SerpResponse): FlightOption[] {
  const destinations = payload.destinations ?? [];
  return destinations.slice(0, 3).map((item) => {
    const record = item as Record<string, unknown>;
    return {
      airline: "No disponible",
      price: parsePrice(record.price),
      duration: "No disponible",
      stops: null,
    };
  });
}

function buildResult(result: SearchFlightsResult): string {
  return JSON.stringify(result);
}

function getBestPrice(options: FlightOption[]): number | null {
  const prices = options
    .map((option) => option.price)
    .filter((price): price is number => typeof price === "number");
  if (prices.length === 0) {
    return null;
  }
  return Math.min(...prices);
}

function normalizeDirectArrivalId(destination: string): string {
  const normalized = destination.trim().toUpperCase();
  return metroCodeMap[normalized] ?? destination;
}

export const searchFlightsTool = tool(
  async ({ origin, destination, searchMode, date, currency }) => {
    const env = getEnv();
    const originIata = origin?.trim().toUpperCase() || env.DEFAULT_ORIGIN_IATA;
    const dateUsed = date ?? toIsoDateIn14Days();
    const currencyUsed = currency ?? "USD";

    const params = new URLSearchParams({
      api_key: env.SERPAPI_API_KEY,
      currency: currencyUsed,
      outbound_date: dateUsed,
      hl: "es",
      gl: "us",
    });

    if (searchMode === "direct") {
      params.set("engine", "google_flights");
      params.set("type", "2");
      params.set("departure_id", originIata);
      params.set("arrival_id", normalizeDirectArrivalId(destination));
    } else {
      params.set("engine", "google_travel_explore");
      params.set("departure_id", originIata);
      params.set("arrival_area_id", destination);
    }

    try {
      const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`);

      if (!response.ok) {
        const errorText = await response.text();
        let note = `No se pudo consultar vuelos en SerpAPI (status ${response.status}).`;
        try {
          const parsed = JSON.parse(errorText) as { error?: string };
          if (parsed.error) {
            note = `${note} ${parsed.error}`;
          }
        } catch {
          if (errorText.trim().length > 0) {
            note = `${note} ${errorText.trim()}`;
          }
        }

        return buildResult({
          origin: originIata,
          destination,
          dateUsed,
          currency: currencyUsed,
          bestPrice: null,
          options: [],
          source: "serpapi",
          notes: note,
        });
      }

      const payload = (await response.json()) as SerpResponse;
      const options =
        searchMode === "direct"
          ? normalizeDirectOptions(payload)
          : normalizeExploreOptions(payload);
      const bestPrice = getBestPrice(options);

      if (options.length === 0) {
        return buildResult({
          origin: originIata,
          destination,
          dateUsed,
          currency: currencyUsed,
          bestPrice: null,
          options: [],
          source: "serpapi",
          notes: "No se encontraron opciones de vuelo para los parámetros indicados.",
        });
      }

      return buildResult({
        origin: originIata,
        destination,
        dateUsed,
        currency: currencyUsed,
        bestPrice,
        options,
        source: "serpapi",
      });
    } catch (error) {
      return buildResult({
        origin: originIata,
        destination,
        dateUsed,
        currency: currencyUsed,
        bestPrice: null,
        options: [],
        source: "serpapi",
        notes:
          error instanceof Error
            ? `Error consultando SerpAPI: ${error.message}`
            : "Error desconocido consultando SerpAPI.",
      });
    }
  },
  {
    name: "search_flights",
    description:
      "Busca precios reales de vuelos con SerpAPI usando Google Flights o Google Travel Explore.",
    schema: z.object({
      origin: z
        .string()
        .min(3)
        .max(3)
        .optional()
        .describe(
          "IATA del origen, por ejemplo BOG. Si no se envía, se usa DEFAULT_ORIGIN_IATA."
        ),
      destination: z.string().min(1).describe("Destino resuelto por resolve_location."),
      searchMode: z
        .enum(["direct", "explore"])
        .describe("Modo de búsqueda según tipo de destino resuelto."),
      date: z.string().optional().describe("Fecha de salida en formato YYYY-MM-DD."),
      currency: z.string().optional().describe("Moneda ISO, por ejemplo USD."),
    }),
  }
);
