<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <section
    class="kanri-view-enter kanri-desktop-panel bg-elevation-1 text-normal rounded-lg border border-elevation-3 p-3"
  >
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-xl font-semibold">{{ monthLabel }}</h2>
      <div class="flex gap-1">
        <button
          type="button"
          class="calendar-button"
          aria-label="Previous month"
          @click="moveMonth(-1)"
        >
          <PhCaretLeft aria-hidden="true" class="size-4" />
        </button>
        <button
          type="button"
          class="calendar-button"
          :disabled="isCurrentMonth"
          @click="month = firstOfMonth(new Date())"
        >
          Today
        </button>
        <button
          type="button"
          class="calendar-button"
          aria-label="Next month"
          @click="moveMonth(1)"
        >
          <PhCaretRight aria-hidden="true" class="size-4" />
        </button>
      </div>
    </div>
    <details class="mb-3 rounded-md border border-elevation-3 p-2 text-sm">
      <summary class="cursor-pointer font-semibold">Google Calendar and iCal</summary>
      <div class="mt-2 grid gap-2">
        <p>Connect a Google iCal feed to show read-only events on this board. Export Brewlane dates as an .ics file to import into Google Calendar.</p>
        <form v-if="!feedConnected" class="flex flex-wrap items-end gap-2" @submit.prevent="connectCalendar">
          <label class="grid min-w-0 flex-1 gap-1">
            Google iCal address
            <input v-model.trim="feedAddress" type="password" maxlength="2048" autocomplete="off" class="rounded-md border border-elevation-3 bg-elevation-2 px-2 py-1" />
          </label>
          <button type="submit" class="calendar-button" :disabled="feedBusy || !feedAddress">Connect Google Calendar</button>
        </form>
        <div class="flex flex-wrap gap-2">
          <button v-if="feedConnected" type="button" class="calendar-button" :disabled="feedBusy" @click="refreshCalendar()">Refresh events</button>
          <button v-if="feedConnected" type="button" class="calendar-button" :disabled="feedBusy" @click="disconnectCalendar">Disconnect</button>
          <button type="button" class="calendar-button" :disabled="exporting" @click="downloadCalendar">Export board dates (.ics)</button>
        </div>
        <p v-if="feedBusy" role="status">Refreshing calendar…</p>
        <p v-if="calendarStatus" role="status">{{ calendarStatus }}</p>
      </div>
    </details>
    <div class="overflow-x-auto">
      <div
        class="grid min-w-[640px] grid-cols-7 border-l border-t border-elevation-3"
      >
        <div
          v-for="name in dayNames"
          :key="name"
          class="bg-elevation-2 border-b border-r border-elevation-3 p-2 text-sm font-medium"
        >
          {{ name }}
        </div>
        <div
          v-for="day in days"
          :key="day.key"
          class="min-h-20 border-b border-r border-elevation-3 p-1.5"
          :class="{ 'bg-elevation-2': !day.inMonth }"
        >
          <span
            class="inline-flex min-w-6 justify-center rounded px-1 text-xs"
            :class="
              day.key === today
                ? 'priority-normal priority-ink font-semibold'
                : 'text-dim-1'
            "
            >{{ day.number }}</span
          >
          <ul class="mt-1 space-y-1">
            <li v-for="item in entries.get(day.key) || []" :key="item.key">
              <button
                type="button"
                class="kanri-calendar-event w-full rounded px-1.5 py-1 text-left text-xs"
                :data-kind="item.kind"
                :class="{ 'line-through opacity-60': item.complete }"
                :title="`${item.kind}: ${item.label}`"
                @click="emit('openCard', item.columnId, item.card)"
              >
                <span
                  class="kanri-calendar-event-kind block text-[0.6875rem] font-semibold"
                  >{{ item.kind }}<template v-if="item.time"> {{ item.time }}</template></span
                >
                <span class="line-clamp-2 break-words">{{ item.label }}</span>
              </button>
            </li>
            <li v-for="event in googleEntries.get(day.key) ?? []" :key="event.key"
              class="kanri-calendar-event rounded px-1.5 py-1 text-xs" data-kind="Google">
              <span class="kanri-calendar-event-kind block text-[0.6875rem] font-semibold">Google Calendar<span v-if="event.time"> · {{ event.time }}</span></span>
              <span class="line-clamp-2 break-words">{{ event.label }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { exportBoardCalendar, googleEventsByDay, parseCalendarFeed } from "@/utils/boardCalendarFeed";
import { PhCaretLeft, PhCaretRight } from "@phosphor-icons/vue";
import type { Card, Column } from "@/types/kanban-types";
import { localDateKey } from "@/utils/cardFeatures";
import { timeBlockDates } from "@/utils/cardTimeBlock";
import { cardDueAt } from "@/utils/boardCards";

const props = defineProps<{
  rows: Array<{ card: Card; column: Column }>;
  today: string;
  boardId: string;
  boardTitle: string;
  allRows: Array<{ card: Card; column: Column }>;
}>();
const emit = defineEmits<{ openCard: [columnId: string, card: Card] }>();
const firstOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);
const month = ref(firstOfMonth(new Date()));
const isCurrentMonth = computed(
  () =>
    localDateKey(month.value) ===
    localDateKey(firstOfMonth(new Date(`${props.today}T12:00:00`)))
);
const monthLabel = computed(() =>
  month.value.toLocaleDateString(undefined, { month: "long", year: "numeric" })
);
const dayNames = Array.from({ length: 7 }, (_, index) =>
  new Date(2024, 0, index + 1).toLocaleDateString(undefined, {
    weekday: "short",
  })
);

function moveMonth(offset: number) {
  month.value = new Date(
    month.value.getFullYear(),
    month.value.getMonth() + offset,
    1
  );
}

const days = computed(() => {
  const offset = (month.value.getDay() + 6) % 7;
  const lastDay = new Date(
    month.value.getFullYear(),
    month.value.getMonth() + 1,
    0
  ).getDate();
  const length = Math.ceil((offset + lastDay) / 7) * 7;
  return Array.from({ length }, (_, index) => {
    const date = new Date(
      month.value.getFullYear(),
      month.value.getMonth(),
      index - offset + 1
    );
    return {
      key: localDateKey(date),
      number: date.getDate(),
      inMonth: date.getMonth() === month.value.getMonth(),
    };
  });
});

const feedAddress = ref("");
const feedConnected = ref(false);
const feedBusy = ref(false);
const exporting = ref(false);
const calendarStatus = ref("");
const remoteEvents = shallowRef<ReturnType<typeof parseCalendarFeed>>([]);
const googleEntries = computed(() => googleEventsByDay(remoteEvents.value, days.value.map((day) => day.key)));
let refreshTimer: ReturnType<typeof setInterval> | undefined;
let mounted = false;

function applyFeed(source: string | null) {
  const parsed = source ? parseCalendarFeed(source) : [];
  remoteEvents.value = parsed;
  feedConnected.value = Boolean(source);
}

async function refreshCalendar(address?: string, quiet = false) {
  if (feedBusy.value) return;
  feedBusy.value = true;
  if (!quiet) calendarStatus.value = "";
  try {
    const source = await invoke<string | null>("calendar_feed", { boardId: props.boardId, url: address ?? null, refresh: true });
    if (!mounted) return;
    applyFeed(source);
    if (source && !quiet) calendarStatus.value = "Google Calendar events updated.";
    feedAddress.value = "";
  } catch (reason) {
    if (!quiet) calendarStatus.value = typeof reason === "string" ? reason : "Could not read the calendar feed.";
  } finally {
    feedBusy.value = false;
  }
}

function connectCalendar() {
  if (feedAddress.value) void refreshCalendar(feedAddress.value);
}

async function disconnectCalendar() {
  if (feedBusy.value) return;
  feedBusy.value = true;
  try {
    await invoke("disconnect_calendar_feed", { boardId: props.boardId });
    applyFeed(null);
    calendarStatus.value = "Google Calendar disconnected.";
  } catch {
    calendarStatus.value = "Could not disconnect the calendar.";
  } finally { feedBusy.value = false; }
}

async function downloadCalendar() {
  if (exporting.value) return;
  exporting.value = true;
  try {
    const path = await save({ defaultPath: "Brewlane board.ics", filters: [{ name: "iCalendar", extensions: ["ics"] }] });
    if (!path) return;
    await writeTextFile(path, exportBoardCalendar(props.boardId, props.boardTitle, props.allRows));
    calendarStatus.value = "Board calendar exported.";
  } catch {
    calendarStatus.value = "Could not export the board calendar.";
  } finally { exporting.value = false; }
}

onMounted(async () => {
  mounted = true;
  try {
    const source = await invoke<string | null>("calendar_feed", { boardId: props.boardId, url: null, refresh: false });
    if (!mounted) return;
    applyFeed(source);
    if (source && navigator.onLine) void refreshCalendar(undefined, true);
  } catch {
    if (mounted) calendarStatus.value = "Could not read the saved Google Calendar.";
  }
  if (mounted) refreshTimer = setInterval(() => {
    if (feedConnected.value && navigator.onLine) void refreshCalendar(undefined, true);
  }, 30 * 60 * 1000);
});

onBeforeUnmount(() => {
  mounted = false;
  clearInterval(refreshTimer);
});

const entries = computed(() => {
  const byDay = new Map<
    string,
    Array<{
      key: string;
      label: string;
      kind: "Deadline" | "Start" | "Checklist" | "Scheduled";
      time?: string;
      complete: boolean;
      card: Card;
      columnId: string;
    }>
  >();
  function add(
    date: string,
    key: string,
    label: string,
    kind: "Deadline" | "Start" | "Checklist" | "Scheduled",
    complete: boolean,
    card: Card,
    column: Column,
    time?: string
  ) {
    const items = byDay.get(date) || [];
    items.push({ key, label, kind, complete, card, columnId: column.id, time });
    byDay.set(date, items);
  }
  const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  for (const { card, column } of props.rows) {
    const due = cardDueAt(card);
    const dueKey = Number.isFinite(due) ? localDateKey(new Date(due)) : "";
    const key = `${column.id}:${card.id}`;
    const block = timeBlockDates(card.timeBlock);
    if (block) {
      for (const day of days.value) {
        const start = new Date(`${day.key}T00:00:00`);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        if (block.start >= end || block.end <= start) continue;
        const time = clock.formatRange(new Date(Math.max(+block.start, +start)), new Date(Math.min(+block.end, +end)));
        add(day.key, key + ":scheduled", card.name, "Scheduled", !!card.isDueDateCompleted, card, column, time);
      }
    }
    if (dueKey)
      add(
        dueKey,
        key + ":due",
        card.name,
        "Deadline",
        !!card.isDueDateCompleted,
        card,
        column
      );
    if (card.startDate && card.startDate !== dueKey)
      add(
        card.startDate,
        key + ":start",
        card.name,
        "Start",
        !!card.isDueDateCompleted,
        card,
        column
      );
    card.tasks?.forEach((task, index) => {
      if (task.dueDate)
        add(
          task.dueDate,
          key + ":task:" + index,
          `${card.name}: ${task.name}`,
          "Checklist",
          task.finished,
          card,
          column
        );
    });
  }
  return byDay;
});
</script>
<style scoped>
.kanri-calendar-event[data-kind="Scheduled"] {
  border-inline-start: 2px solid var(--accent);
}
.calendar-button {
  background: var(--elevation-3);
  @apply rounded px-2 py-1 text-sm;
}
.calendar-button:hover {
  background: var(--elevation-2);
}
.calendar-button:active:not(:disabled) {
  background: var(--elevation-1);
}
.calendar-button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
</style>
