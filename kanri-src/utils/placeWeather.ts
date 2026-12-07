import { invoke } from "@tauri-apps/api/core";
import { z } from "zod";
import type { BoardPlace, BoardRoute, Card } from "@/types/kanban-types";
import { localDateKey } from "@/utils/cardFeatures";

const sampleSchema = z.object({
  time: z.string().datetime(),
  data: z.object({
    instant: z.object({ details: z.object({ air_temperature: z.number(), wind_speed: z.number() }) }),
    next_1_hours: z.object({ summary: z.object({ symbol_code: z.string() }) }).optional(),
    next_6_hours: z.object({ summary: z.object({ symbol_code: z.string() }) }).optional(),
  }),
});
const forecastSchema = z.object({ properties: z.object({
  meta: z.object({ updated_at: z.string().datetime() }),
  timeseries: z.array(sampleSchema).min(1),
}) });
type ForecastData = z.infer<typeof forecastSchema>;
type Response = { data: unknown; expires?: string; lastModified?: string };
type Cached = { data: ForecastData; expires: number; lastModified?: string };

const cache = new Map<string, Cached>();
const pending = new Map<string, Promise<ForecastData>>();
const failed = new Map<string, number>();
const minutes = 60_000;

export const weatherConsentKey = "kanri-met-weather-terms-2026-11-05";

export function weatherForecastWindow(now = new Date()) {
  const today = localDateKey(now);
  const end = new Date(now);
  end.setDate(end.getDate() + 9);
  return { today, lastDay: localDateKey(end) };
}

export function loadPlaceForecast(lat: number, lng: number): Promise<ForecastData> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const previous = cache.get(key);
  if (previous && previous.expires > Date.now()) return Promise.resolve(previous.data);
  const request = pending.get(key);
  if (request) return request;
  if ((failed.get(key) ?? 0) > Date.now()) return Promise.reject(new Error("Please try again in a minute."));
  const next = invoke<Response>("map_weather", { lat, lng, modifiedSince: previous?.lastModified })
    .then(({ data, expires, lastModified }) => {
      const forecast = data === null && previous ? previous.data : forecastSchema.parse(data);
      cache.delete(key);
      cache.set(key, { data: forecast, expires: Math.max(Date.now() + 10 * minutes, Date.parse(expires ?? "") || 0),
        lastModified: lastModified ?? (data === null ? previous?.lastModified : undefined) });
      if (cache.size > 200) cache.delete(cache.keys().next().value!);
      failed.delete(key);
      return forecast;
    })
    .catch((error: unknown) => {
      failed.set(key, Date.now() + minutes);
      throw error;
    })
    .finally(() => pending.delete(key));
  pending.set(key, next);
  return next;
}

export function cardVisitDate(card?: Pick<Card, "startDate" | "dueDate">) {
  if (card?.startDate) return card.startDate;
  const due = new Date(card?.dueDate ?? "");
  return Number.isFinite(due.getTime()) ? localDateKey(due) : undefined;
}

export function placeVisitDates(place: BoardPlace, routes: BoardRoute[]) {
  return [...new Set(routes.flatMap((route) => route.stops.flatMap((stop) => {
    const matchesPlace = stop.placeId === place.id ||
      (stop.cardId && stop.cardId === place.cardId && stop.lat === place.lat && stop.lng === place.lng);
    return matchesPlace && stop.visitDate ? [stop.visitDate] : [];
  })))].sort();
}

export function forecastForDate(data: ForecastData, date: string) {
  const samples = data.properties.timeseries.filter((sample) => localDateKey(new Date(sample.time)) === date);
  if (!samples.length) return undefined;
  const closestToNoon = samples.filter((sample) => sample.data.next_1_hours || sample.data.next_6_hours)
    .reduce<typeof samples[number] | undefined>((best, sample) => {
      const distance = (time: string) => {
        const moment = new Date(time);
        return Math.abs(moment.getHours() * 60 + moment.getMinutes() - 720);
      };
      return !best || distance(sample.time) < distance(best.time) ? sample : best;
    }, undefined);
  const period = closestToNoon?.data.next_1_hours ?? closestToNoon?.data.next_6_hours;
  const weather = period?.summary.symbol_code.split("_")[0];
  const conditions = weather?.replace(/(and|showers|thunder)/g, " $1 ").replace(/(partly|light|heavy)(?=[a-z])/g, "$1 ").trim().replace(/ +/g, " ");
  const temperatures = samples.map((sample) => sample.data.instant.details.air_temperature);
  return {
    low: Math.round(Math.min(...temperatures)),
    high: Math.round(Math.max(...temperatures)),
    wind: Math.round(Math.max(...samples.map((sample) => sample.data.instant.details.wind_speed)) * 3.6),
    conditions: conditions === "clearsky" ? "Clear sky" : conditions,
    updated: data.properties.meta.updated_at,
  };
}
