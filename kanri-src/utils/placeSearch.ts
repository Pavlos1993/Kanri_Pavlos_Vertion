import { z } from "zod";

export interface PlaceMatch {
  name: string;
  detail: string;
  lat: number;
  lng: number;
}

const responseSchema = z.object({ features: z.array(z.unknown()) });
const featureSchema = z.object({
  geometry: z.object({ type: z.literal("Point"), coordinates: z.tuple([
    z.number().min(-180).max(180), z.number().min(-85).max(85),
  ]) }),
  properties: z.record(z.unknown()),
});

export async function searchPlaces(query: string, signal: AbortSignal): Promise<PlaceMatch[]> {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "6");
  const response = await fetch(url, { signal, credentials: "omit", redirect: "error" });
  if (!response.ok) throw new Error("Place search is unavailable.");
  const { features } = responseSchema.parse(await response.json());
  const seen = new Set<string>();
  const matches: PlaceMatch[] = [];

  for (const raw of features.slice(0, 6)) {
    const feature = featureSchema.safeParse(raw);
    if (!feature.success) continue;
    const { geometry, properties } = feature.data;
    const text = (key: string) => typeof properties[key] === "string" ? properties[key].trim().slice(0, 120) : "";
    const street = [text("street"), text("housenumber")].filter(Boolean).join(" ");
    const name = (text("name") || street || text("city") || text("locality")).slice(0, 120);
    if (!name) continue;
    const detail = [...new Set([street, text("locality"), text("city"), text("state"), text("country")])]
      .filter((value) => value && value !== name).join(", ");
    const [lng, lat] = geometry.coordinates;
    const key = `${name.toLocaleLowerCase()}:${lat.toFixed(5)}:${lng.toFixed(5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    matches.push({ name, detail, lat, lng });
  }
  return matches;
}
