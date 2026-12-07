import type { Board, BoardPlace } from "../types/kanban-types";
import { searchPlaces } from "./placeSearch";

export interface AgentPlaceEdit {
  operation: "add" | "rename" | "remove";
  place_id: string | null;
  name: string | null;
  query: string | null;
  latitude: number | null;
  longitude: number | null;
}

type ResolvedAdd = { name: string; lat: number; lng: number };

const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export async function resolveAgentPlace(edit: AgentPlaceEdit): Promise<ResolvedAdd | undefined> {
  const name = typeof edit.name === "string" ? edit.name.trim().slice(0, 120) : "";
  if (typeof edit.latitude === "number" && typeof edit.longitude === "number" &&
      Math.abs(edit.latitude) <= 85 && Math.abs(edit.longitude) <= 180 && name) {
    return { name, lat: edit.latitude, lng: edit.longitude };
  }
  if (typeof edit.query !== "string" || !edit.query.trim()) return;
  const matches = await searchPlaces(edit.query.trim().slice(0, 240), AbortSignal.timeout(6000));
  const candidates = name ? matches.filter((match) => normalize(match.name) === normalize(name)) : matches;
  const [first, ...others] = candidates;
  if (!first || others.some((match) => Math.abs(match.lat - first.lat) > 0.01 || Math.abs(match.lng - first.lng) > 0.01)) return;
  return { name: name || first.name, lat: first.lat, lng: first.lng };
}

export function editAgentPlace(
  board: Board, cardId: string, edit: AgentPlaceEdit, resolved: ResolvedAdd | undefined, newId: () => string,
): "changed" | "unchanged" | "unresolved" {
  if (edit.operation === "add") {
    if (!resolved) return "unresolved";
    const places = (board.mapPlaces ??= []);
    if (places.some((place) => place.cardId === cardId &&
      (normalize(place.name) === normalize(resolved.name) ||
        (Math.abs(place.lat - resolved.lat) < 0.0001 && Math.abs(place.lng - resolved.lng) < 0.0001)))) {
      return "unchanged";
    }
    const place: BoardPlace = { ...resolved, cardId, id: newId() };
    places.push(place);
    board.mapEnabled = true;
    return "changed";
  }
  const places = board.mapPlaces ?? [];
  const place = places.find((entry) => entry.id === edit.place_id && entry.cardId === cardId);
  if (!place) return "unresolved";
  if (edit.operation === "rename") {
    const name = typeof edit.name === "string" ? edit.name.trim().slice(0, 120) : "";
    if (!name || name === place.name) return "unchanged";
    place.name = name;
    return "changed";
  }
  if (edit.operation === "remove") {
    if (board.mapRoutes?.some((route) => route.stops.some((stop) => stop.placeId === place.id))) return "unresolved";
    board.mapPlaces = places.filter((entry) => entry !== place);
    return "changed";
  }
  return "unresolved";
}
