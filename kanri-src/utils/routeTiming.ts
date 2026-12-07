import type { BoardRoute } from "@/types/kanban-types";
import { localDateKey } from "@/utils/cardFeatures";

export const maxStayMinutes = 1440;

export function toLocalDateTime(iso?: string) {
  if (!iso) return "";
  const time = new Date(iso);
  if (!Number.isFinite(time.getTime())) return "";
  const clock = [time.getHours(), time.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
  return `${localDateKey(time)}T${clock}`;
}

export function parseLocalDateTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return undefined;
  const time = new Date(value);
  if (!Number.isFinite(time.getTime())) return undefined;
  const iso = time.toISOString();
  return toLocalDateTime(iso) === value ? iso : undefined;
}

function readTime(value?: string) {
  const millis = value ? Date.parse(value) : NaN;
  return Number.isFinite(millis) ? millis : undefined;
}

export function calculateRouteTiming(route: BoardRoute) {
  const start = readTime(route.startsAt);
  if (start === undefined) return undefined;
  const finishBy = readTime(route.finishBy);
  const legs = route.estimate?.legs;
  const canSchedule = legs?.length === route.stops.length - 1;
  let previousDeparture = start;
  const stops = route.stops.map((stop, index) => {
    const stay = Number.isInteger(stop.stayMinutes) && stop.stayMinutes! >= 0 && stop.stayMinutes! <= maxStayMinutes
      ? stop.stayMinutes! : 0;
    const leg = index && canSchedule ? legs?.[index - 1] : undefined;
    if (index && (!leg || !Number.isFinite(leg.duration) || leg.duration < 0)) previousDeparture = NaN;
    const arrival = previousDeparture + (leg?.duration ?? 0) * 1000;
    previousDeparture = arrival + stay * 60_000;
    return {
      arrival: Number.isFinite(arrival) ? arrival : undefined,
      departure: Number.isFinite(previousDeparture) ? previousDeparture : undefined,
      stay,
    };
  });
  const finish = route.stops.length >= 2 ? stops.at(-1)?.departure : undefined;
  const finishDelay = finish !== undefined && finishBy !== undefined && finish > finishBy
    ? Math.max(1, Math.ceil((finish - finishBy) / 60_000))
    : 0;
  return { start, stops, finish, finishDelay, missingTravel: finish === undefined };
}

const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const datedClock = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
export function formatRouteTime(time: number, start: number) {
  return (localDateKey(new Date(time)) === localDateKey(new Date(start)) ? clock : datedClock).format(time);
}

export function routeDateConflict(arrival?: number, plannedDate?: string) {
  return arrival !== undefined && Boolean(plannedDate) && localDateKey(new Date(arrival)) !== plannedDate;
}
