export interface CardTimeBlock {
  startsAt: string;
  durationMinutes: number;
}

export function makeTimeBlock(day: string, time: string, duration: number): CardTimeBlock | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time) ||
    !Number.isInteger(duration) || duration < 1 || duration > 1440) return;
  const start = new Date(`${day}T${time}:00`);
  if (!Number.isFinite(start.getTime())) return;
  const localDay = [start.getFullYear(), start.getMonth() + 1, start.getDate()].map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
  if (localDay !== day || localClock(start) !== time) return;
  return { startsAt: start.toISOString(), durationMinutes: duration };
}

export function localClock(date: Date) {
  return [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
}

export function timeBlockDates(block?: CardTimeBlock) {
  if (!block || typeof block.startsAt !== "string" ||
    !Number.isInteger(block.durationMinutes) || block.durationMinutes < 1 || block.durationMinutes > 1440) return;
  const start = new Date(block.startsAt);
  if (!Number.isFinite(start.getTime())) return;
  return { start, end: new Date(start.getTime() + block.durationMinutes * 60_000) };
}
