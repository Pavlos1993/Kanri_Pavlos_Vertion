import type { DeadlineNotification } from "@/utils/boardNotifications";
// SPDX-License-Identifier: Apache-2.0

import type { Card, Column, RepeatRule } from "@/types/kanban-types";
import { generateUniqueID } from "@/utils/idGenerator";

export function recordCardActivity(
  card: Card,
  action: string,
  detail?: string,
  now = new Date()
) {
  card.activity = [
    { at: now.toISOString(), action, detail },
    ...(card.activity || []),
  ].slice(0, 100);
}

export function instantiateCard(
  source: Card,
  action: "template" | "repeat"
): Card {
  const card: Card = {
    ...JSON.parse(JSON.stringify(source)),
    id: generateUniqueID(),
    archivedAt: undefined,
    isDueDateCompleted: false,
    remindedFor: undefined,
    timeEntries: undefined,
    timerStartedAt: undefined,
    activity: [],
    columnVisits: undefined,
    comments: undefined,
    assignees: undefined,
    agentAssignedAt: undefined,
    parentCardId: undefined,
    appliedLinkedCardRules: undefined,
    blockedBy: undefined,
    repeat: undefined,
    tasks: source.tasks?.map((task) => ({
      ...task,
      id: generateUniqueID(),
      finished: false,
    })),
  };
  if (action === "template") {
    card.dueDate = undefined;
    card.startDate = undefined;
    if (card.tasks)
      card.tasks = card.tasks.map(({ dueDate: _date, ...task }) => task);
  }
  recordCardActivity(
    card,
    action === "template" ? "fromTemplate" : "recurrenceCreated"
  );
  return card;
}

export function nextOccurrence(
  current: Date,
  interval: RepeatRule["interval"],
  anchorDay = current.getDate()
): Date {
  const next = new Date(current);
  if (interval === "monthly") {
    next.setDate(1);
    next.setMonth(next.getMonth() + 1);
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(anchorDay, last));
  } else {
    next.setDate(next.getDate() + (interval === "weekly" ? 7 : 1));
  }
  return next;
}

export function runScheduledCards(
  columns: Column[],
  now: number,
  defaultReminder?: number
) {
  const reminders: DeadlineNotification[] = [];
  let changed = false;

  for (const column of columns) {
    if (column.archivedAt) continue;
    const copies: Card[] = [];
    for (const card of column.cards) {
      if (card.archivedAt || card.name === "---") continue;
      const due = card.dueDate && new Date(card.dueDate);
      const reminder = card.reminderMinutes === undefined ? defaultReminder : card.reminderMinutes;
      if (
        due &&
        Number.isFinite(due.getTime()) &&
        !card.isDueDateCompleted &&
        typeof reminder === "number" &&
        card.remindedFor !== due.toISOString() &&
        now >= due.getTime() - reminder * 60_000
      ) {
        card.remindedFor = due.toISOString();
        reminders.push({
          id: JSON.stringify([card.id ?? [column.id, card.name], card.remindedFor]),
          cardId: card.id,
          columnId: column.id,
          title: card.name,
          dueAt: card.remindedFor,
          read: false,
        });
        changed = true;
      }
      if (!card.repeat) continue;

      const runAt = new Date(card.repeat.nextAt);
      if (!Number.isFinite(runAt.getTime()) || runAt.getTime() > now) continue;
      const copy = instantiateCard(card, "repeat");
      copy.dueDate = runAt.toISOString();
      copy.startDate = undefined;
      if (copy.tasks)
        copy.tasks = copy.tasks.map(({ dueDate: _date, ...task }) => task);
      copies.push(copy);

      const anchorDay = card.repeat.anchorDay ?? runAt.getDate();
      let next = nextOccurrence(runAt, card.repeat.interval, anchorDay);
      // One catch-up copy per card keeps reopening an old board predictable.
      for (let skipped = 0; next.getTime() <= now && skipped < 365; skipped++) {
        next = nextOccurrence(next, card.repeat.interval, anchorDay);
      }
      if (next.getTime() <= now)
        next = nextOccurrence(new Date(now), card.repeat.interval, anchorDay);
      card.repeat.anchorDay = anchorDay;
      card.repeat.nextAt = next.toISOString();
      changed = true;
    }
    column.cards.push(...copies);
  }
  return { changed, reminders };
}

export function localDateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
