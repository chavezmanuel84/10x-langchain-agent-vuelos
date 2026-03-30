import { afterEach, describe, expect, it, vi } from "vitest";
import { searchFlightsTool } from "../src/agent/tools/searchFlights.js";

vi.mock("../src/config/env.js", () => ({
  getEnv: vi.fn(() => ({
    SERPAPI_API_KEY: "test-serpapi-key",
    DEFAULT_ORIGIN_IATA: "BOG",
  })),
}));

describe("searchFlightsTool", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("retorna opciones simplificadas cuando la API responde", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        best_flights: [
          {
            price: 850,
            total_duration: "18h 20m",
            flights: [{ airline: "Iberia" }],
            layovers: [1],
          },
          {
            price: 790,
            total_duration: "17h 10m",
            flights: [{ airline: "LATAM" }],
            layovers: [],
          },
          {
            price: 910,
            total_duration: "20h 00m",
            flights: [{ airline: "Air Europa" }],
            layovers: [1, 2],
          },
          {
            price: 999,
            total_duration: "22h 00m",
            flights: [{ airline: "Otra Airline" }],
            layovers: [1, 2, 3],
          },
        ],
      }),
    } as Response);

    const raw = await searchFlightsTool.invoke({
      origin: "MEX",
      destination: "MAD",
      searchMode: "direct",
      date: "2026-04-20",
      currency: "USD",
    });
    const result = JSON.parse(raw);

    expect(result.origin).toBe("MEX");
    expect(result.destination).toBe("MAD");
    expect(result.bestPrice).toBe(790);
    expect(result.options).toHaveLength(3);
    expect(result.source).toBe("serpapi");
    expect(fetchMock).toHaveBeenCalled();
    const calledUrl = String(fetchMock.mock.calls[0][0]);
    expect(calledUrl).toContain("arrival_id=MAD");
  });

  it("expande códigos metro conocidos para búsquedas directas", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ best_flights: [] }),
    } as Response);

    await searchFlightsTool.invoke({
      origin: "BOG",
      destination: "TYO",
      searchMode: "direct",
      date: "2026-04-20",
      currency: "USD",
    });

    expect(fetchMock).toHaveBeenCalled();
    const calledUrl = String(fetchMock.mock.calls[0][0]);
    expect(calledUrl).toContain("arrival_id=NRT%2CHND");
  });

  it("retorna options vacías cuando no hay resultados", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({}),
    } as Response);

    const raw = await searchFlightsTool.invoke({
      destination: "Japan",
      searchMode: "explore",
      currency: "USD",
    });
    const result = JSON.parse(raw);

    expect(result.origin).toBe("BOG");
    expect(result.bestPrice).toBeNull();
    expect(result.options).toHaveLength(0);
    expect(result.notes).toContain("No se encontraron opciones");
  });

  it("retorna error controlado cuando falla la API", async () => {
    vi.spyOn(global, "fetch").mockRejectedValue(new Error("network down"));

    const raw = await searchFlightsTool.invoke({
      origin: "BOG",
      destination: "TYO",
      searchMode: "direct",
    });
    const result = JSON.parse(raw);

    expect(result.bestPrice).toBeNull();
    expect(result.options).toHaveLength(0);
    expect(result.notes).toContain("Error consultando SerpAPI");
  });
});
