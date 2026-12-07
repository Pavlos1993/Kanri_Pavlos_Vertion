import { invoke } from "@tauri-apps/api/core";
import { z } from "zod";
import { maxStayMinutes } from "@/utils/routeTiming";
import type { BoardRouteStop, RouteEstimate, RouteMode } from "@/types/kanban-types";

export const maxRouteStops = 12;
const coordinate = z.tuple([z.number().min(-180).max(180), z.number().min(-85).max(85)]);
const leg = z.object({ distance: z.number().nonnegative(), duration: z.number().nonnegative() });
export const routeEstimateSchema = leg.extend({
  path: z.array(coordinate).min(2).max(30000),
  legs: z.array(leg).min(1).max(maxRouteStops - 1),
});
const responseSchema = z.object({
  code: z.literal("Ok"),
  routes: z.tuple([leg.extend({ geometry: z.object({ type: z.literal("LineString"), coordinates: routeEstimateSchema.shape.path }), legs: routeEstimateSchema.shape.legs })]),
});
export const boardRouteSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  mode: z.enum(["driving", "walking"]),
  startsAt: z.string().datetime().optional(),
  finishBy: z.string().datetime().optional(),
  stops: z.array(z.object({
    id: z.string().min(1), name: z.string().trim().min(1).max(120),
    lat: z.number().min(-85).max(85), lng: z.number().min(-180).max(180),
    placeId: z.string().optional(), cardId: z.string().optional(), visitDate: z.string().date().optional(),
    stayMinutes: z.number().int().min(0).max(maxStayMinutes).optional(),
  })).min(2).max(maxRouteStops),
  estimate: routeEstimateSchema.optional(),
  importedPath: routeEstimateSchema.shape.path.optional(),
}).refine((route) => !route.estimate || route.estimate.legs.length === route.stops.length - 1)
  .refine((route) => !route.finishBy || Boolean(route.startsAt && Date.parse(route.finishBy) >= Date.parse(route.startsAt)));

export function routeGeometry(route: Pick<import("@/types/kanban-types").BoardRoute, "estimate" | "importedPath" | "stops">) {
  return route.estimate?.path ?? route.importedPath ?? route.stops.map(({ lng, lat }) => [lng, lat] as [number, number]);
}

export async function calculateBoardRoute(mode: RouteMode, stops: BoardRouteStop[]): Promise<RouteEstimate> {
  const result = await invoke<unknown>("calculate_map_route", { mode, stops: stops.map(({ lng, lat }) => [lng, lat]) });
  const parsed = responseSchema.safeParse(result);
  if (!parsed.success || parsed.data.routes[0].legs.length !== stops.length - 1) {
    throw new Error("No usable route was returned. Try another mode or move a stop closer to a street or path.");
  }
  const { distance, duration, geometry, legs } = parsed.data.routes[0];
  return { distance, duration, path: geometry.coordinates, legs };
}

export function formatRouteDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

export function formatRouteDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

export const routeModeLabel: Record<RouteMode, string> = { driving: "Driving", walking: "Walking" };
