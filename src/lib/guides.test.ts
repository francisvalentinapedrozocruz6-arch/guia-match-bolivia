import { describe, expect, it } from "vitest";
import { filterGuides, type Guide } from "./guides";

const g = (o: Partial<Guide>): Guide =>
  ({ display_name: "X", city: "La Paz", country: "Bolivia", languages: ["Español"], specialties: ["Cultural"], price_per_hour: 20, ...o }) as Guide;

describe("filterGuides", () => {
  const list = [g({ city: "Sucre", price_per_hour: 20 }), g({ city: "Uyuni", languages: ["Inglés"], specialties: ["Aventura"], price_per_hour: 40 })];
  it("filters by destination", () => expect(filterGuides(list, { q: "uyu" })).toHaveLength(1));
  it("filters by language", () => expect(filterGuides(list, { idioma: "Inglés" })[0]?.city).toBe("Uyuni"));
  it("filters by tourism type", () => expect(filterGuides(list, { tipo: "Cultural" })[0]?.city).toBe("Sucre"));
  it("filters by max budget", () => expect(filterGuides(list, { max: 30 })).toHaveLength(1));
});
