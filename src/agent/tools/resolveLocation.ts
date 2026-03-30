import { tool } from "@langchain/core/tools";
import { z } from "zod";

type ResolvedType = "airport" | "city" | "country" | "unknown";
type SearchMode = "direct" | "explore" | "unknown";

interface ResolveLocationResult {
  input: string;
  resolvedType: ResolvedType;
  resolvedValue: string | null;
  searchMode: SearchMode;
  notes?: string;
}

const locationMap: Record<
  string,
  { resolvedType: Exclude<ResolvedType, "unknown">; resolvedValue: string }
> = {
  bog: { resolvedType: "airport", resolvedValue: "BOG" },
  bogota: { resolvedType: "city", resolvedValue: "BOG" },
  tyo: { resolvedType: "airport", resolvedValue: "TYO" },
  tokyo: { resolvedType: "city", resolvedValue: "TYO" },
  mad: { resolvedType: "airport", resolvedValue: "MAD" },
  madrid: { resolvedType: "city", resolvedValue: "MAD" },
  nyc: { resolvedType: "airport", resolvedValue: "NYC" },
  "new york": { resolvedType: "city", resolvedValue: "NYC" },
  japon: { resolvedType: "country", resolvedValue: "Japan" },
  japan: { resolvedType: "country", resolvedValue: "Japan" },
  espana: { resolvedType: "country", resolvedValue: "Spain" },
  spain: { resolvedType: "country", resolvedValue: "Spain" },
};

function normalizeLocation(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function buildResult(
  input: string,
  resolvedType: ResolvedType,
  resolvedValue: string | null,
  searchMode: SearchMode,
  notes?: string
): string {
  const payload: ResolveLocationResult = {
    input,
    resolvedType,
    resolvedValue,
    searchMode,
    ...(notes ? { notes } : {}),
  };

  return JSON.stringify(payload);
}

export const resolveLocationTool = tool(
  async ({ location }) => {
    const normalized = normalizeLocation(location);
    const found = locationMap[normalized];

    if (!found) {
      return buildResult(
        location,
        "unknown",
        null,
        "unknown",
        "Ubicación no reconocida en el mapeo interno."
      );
    }

    const searchMode: SearchMode =
      found.resolvedType === "country" ? "explore" : "direct";

    return buildResult(
      location,
      found.resolvedType,
      found.resolvedValue,
      searchMode
    );
  },
  {
    name: "resolve_location",
    description:
      "Resuelve una ubicación (ciudad o país) para determinar parámetros de búsqueda de vuelos.",
    schema: z.object({
      location: z.string().min(1).describe("Ubicación destino proporcionada por el usuario."),
    }),
  }
);
