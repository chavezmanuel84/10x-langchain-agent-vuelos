import { describe, expect, it } from "vitest";
import { resolveLocationTool } from "../src/agent/tools/resolveLocation.js";

describe("resolveLocationTool", () => {
  it("resuelve un código de aeropuerto conocido", async () => {
    const result = await resolveLocationTool.invoke({ location: "TYO" });
    const parsed = JSON.parse(result);

    expect(parsed.input).toBe("TYO");
    expect(parsed.resolvedType).toBe("airport");
    expect(parsed.resolvedValue).toBe("TYO");
    expect(parsed.searchMode).toBe("direct");
  });

  it("resuelve una ciudad conocida", async () => {
    const result = await resolveLocationTool.invoke({ location: "Bogotá" });
    const parsed = JSON.parse(result);

    expect(parsed.input).toBe("Bogotá");
    expect(parsed.resolvedType).toBe("city");
    expect(parsed.resolvedValue).toBe("BOG");
    expect(parsed.searchMode).toBe("direct");
  });

  it("resuelve un país conocido", async () => {
    const result = await resolveLocationTool.invoke({ location: "Japón" });
    const parsed = JSON.parse(result);

    expect(parsed.input).toBe("Japón");
    expect(parsed.resolvedType).toBe("country");
    expect(parsed.resolvedValue).toBe("Japan");
    expect(parsed.searchMode).toBe("explore");
  });

  it("retorna unknown cuando no encuentra la ubicación", async () => {
    const result = await resolveLocationTool.invoke({ location: "Atlantis" });
    const parsed = JSON.parse(result);

    expect(parsed.resolvedType).toBe("unknown");
    expect(parsed.resolvedValue).toBeNull();
    expect(parsed.searchMode).toBe("unknown");
  });
});
