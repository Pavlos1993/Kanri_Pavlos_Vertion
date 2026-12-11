import type { Card } from "@/types/kanban-types";

export function loggedCardSeconds(card: Card) {
  return (card.timeEntries ?? []).reduce((total, entry) => total + entry.seconds, 0);
}

export function runningCardSeconds(card: Card, now: number) {
  const started = Date.parse(card.timerStartedAt ?? "");
  return Number.isFinite(started) ? Math.max(0, Math.floor((now - started) / 1000)) : 0;
}

export function formatLoggedTime(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}
