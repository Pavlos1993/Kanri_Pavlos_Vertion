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
                  >{{ item.kind }}</span
                >
                <span class="line-clamp-2 break-words">{{ item.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { PhCaretLeft, PhCaretRight } from "@phosphor-icons/vue";
import type { Card, Column } from "@/types/kanban-types";
import { localDateKey } from "@/utils/cardFeatures";
import { cardDueAt } from "@/utils/boardCards";

const props = defineProps<{
  rows: Array<{ card: Card; column: Column }>;
  today: string;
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

const entries = computed(() => {
  const byDay = new Map<
    string,
    Array<{
      key: string;
      label: string;
      kind: "Deadline" | "Start" | "Checklist";
      complete: boolean;
      card: Card;
      columnId: string;
    }>
  >();
  function add(
    date: string,
    key: string,
    label: string,
    kind: "Deadline" | "Start" | "Checklist",
    complete: boolean,
    card: Card,
    column: Column
  ) {
    const items = byDay.get(date) || [];
    items.push({ key, label, kind, complete, card, columnId: column.id });
    byDay.set(date, items);
  }
  for (const { card, column } of props.rows) {
    const due = cardDueAt(card);
    const dueKey = Number.isFinite(due) ? localDateKey(new Date(due)) : "";
    const key = `${column.id}:${card.id}`;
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
