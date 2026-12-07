import { timeBlockDates } from "./cardTimeBlock";
import ICAL from "ical.js";
import type { Card, Column } from "@/types/kanban-types";
import { cardDueAt } from "@/utils/boardCards";
import { localDateKey } from "@/utils/cardFeatures";

type CalendarRow = { card: Card; column: Column };
type GoogleOccurrence = { key: string; label: string; time: string };

export function parseCalendarFeed(source: string) {
  const component = new ICAL.Component(ICAL.parse(source));
  if (component.name !== "vcalendar") throw new Error("Invalid iCal calendar.");
  for (const zone of component.getAllSubcomponents("vtimezone")) {
    ICAL.TimezoneService.register(new ICAL.Timezone({ component: zone }));
  }
  const main = new Map<string, ICAL.Event>();
  const exceptions: ICAL.Event[] = [];
  for (const item of component.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(item);
    if (!event.uid || !event.startDate) continue;
    if (event.isRecurrenceException()) exceptions.push(event);
    else main.set(event.uid, event);
  }
  for (const exception of exceptions) main.get(exception.uid)?.relateException(exception);
  return [...main.values()];
}

export function googleEventsByDay(events: ICAL.Event[], dayKeys: string[]) {
  const days = new Map<string, GoogleOccurrence[]>();
  if (!dayKeys.length) return days;
  const first = dayKeys[0];
  const last = dayKeys.at(-1)!;
  const dateKey = (time: ICAL.Time) => time.isDate ? time.toString() : localDateKey(time.toJSDate());
  let remaining = 100_000;
  function paint(event: ICAL.Event, start: ICAL.Time, end: ICAL.Time) {
    if (event.component.getFirstPropertyValue("status") === "CANCELLED") return;
    const startKey = dateKey(start);
    const endKey = dateKey(end);
    const endAtMidnight = end.isDate || /^00:00:00$/.test(end.toJSDate().toTimeString().slice(0, 8));
    for (const day of dayKeys) {
      if (day < startKey || (day !== startKey && (day > endKey || (day === endKey && endAtMidnight)))) continue;
      const bucket = days.get(day) ?? [];
      if (bucket.length >= 100) continue;
      bucket.push({
        key: `${event.uid}:${start.toString()}`,
        label: event.summary || "Untitled event",
        time: start.isDate || day !== startKey ? "" : start.toJSDate().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
      });
      days.set(day, bucket);
    }
  }
  for (const event of events) {
    if (!event.isRecurring()) {
      if (dateKey(event.startDate) <= last && dateKey(event.endDate) >= first) paint(event, event.startDate, event.endDate);
      continue;
    }
    const iterator = event.iterator();
    for (let count = 0; count < 10_000 && remaining > 0; count++, remaining--) {
      const occurrence = iterator.next();
      if (!occurrence || dateKey(occurrence) > last) break;
      const details = event.getOccurrenceDetails(occurrence);
      if (dateKey(details.endDate) >= first && dateKey(details.startDate) <= last) {
        paint(details.item, details.startDate, details.endDate);
      }
    }
  }
  return days;
}

export function exportBoardCalendar(boardId: string, title: string, rows: CalendarRow[]) {
  const calendar = new ICAL.Component("vcalendar");
  calendar.addPropertyWithValue("version", "2.0");
  calendar.addPropertyWithValue("prodid", "-//Kanri//Board calendar//EN");
  calendar.addPropertyWithValue("x-wr-calname", title);
  const stamp = ICAL.Time.fromJSDate(new Date(), true);
  function add(id: string, label: string, date: ICAL.Time, description: string, end?: ICAL.Time) {
    const entry = new ICAL.Component("vevent");
    entry.addPropertyWithValue("uid", `${boardId}-${id}@kanri.local`);
    entry.addPropertyWithValue("dtstamp", stamp);
    entry.addPropertyWithValue("dtstart", date);
    if (end) entry.addPropertyWithValue("dtend", end);
    entry.addPropertyWithValue("summary", label);
    entry.addPropertyWithValue("description", description);
    calendar.addSubcomponent(entry);
  }
  function allDay(date: string) {
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? ICAL.Time.fromDateString(date) : undefined;
  }
  for (const [index, { card, column }] of rows.entries()) {
    const id = card.id ?? `${column.id}-${index}`;
    const due = cardDueAt(card);
    const note = `${title} / ${column.title}`;
    const block = timeBlockDates(card.timeBlock);
    if (block) add(`${id}-scheduled`, card.name, ICAL.Time.fromJSDate(block.start, true), note, ICAL.Time.fromJSDate(block.end, true));
    if (Number.isFinite(due)) add(`${id}-due`, `Due: ${card.name}`, ICAL.Time.fromJSDate(new Date(due), true), note);
    const start = allDay(card.startDate ?? "");
    if (start && (!Number.isFinite(due) || localDateKey(new Date(due)) !== card.startDate)) add(`${id}-start`, `Start: ${card.name}`, start, note);
    for (const [taskIndex, task] of (card.tasks ?? []).entries()) {
      const date = allDay(task.dueDate ?? "");
      if (date) add(`${id}-task-${task.id ?? taskIndex}`, `${card.name}: ${task.name}`, date, note);
    }
  }
  return calendar.toString() + "\r\n";
}
