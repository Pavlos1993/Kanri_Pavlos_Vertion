<template>
  <section class="kanri-desktop-panel bg-elevation-1 p-4">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 class="flex items-center gap-2 text-xl font-semibold"><PhChartBarHorizontal class="size-5" aria-hidden="true" /> {{ monthTitle }}</h2>
      <div class="flex gap-2">
        <button type="button" class="bg-elevation-2 rounded-md p-1.5" aria-label="Previous month" @click="shift(-1)"><PhCaretLeft class="size-4" aria-hidden="true" /></button>
        <button type="button" class="bg-elevation-2 rounded-md px-2 text-sm" @click="month = firstOfMonth(new Date())">Today</button>
        <button type="button" class="bg-elevation-2 rounded-md p-1.5" aria-label="Next month" @click="shift(1)"><PhCaretRight class="size-4" aria-hidden="true" /></button>
      </div>
    </div>
    <p v-if="!entries.length" class="text-dim-1 py-4 text-sm">No dated cards in this month.</p>
    <div v-else class="overflow-x-auto">
      <div class="min-w-[48rem]">
        <div class="kanri-timeline-row border-b border-elevation-3 pb-1 text-xs" :style="grid">
          <span>Card</span>
          <span v-for="day in days" :key="day" class="text-dim-1 text-center">{{ day }}</span>
        </div>
        <div v-for="entry in entries" :key="entry.card.id" class="kanri-timeline-row border-b border-elevation-3 py-1.5" :style="grid">
          <button type="button" class="truncate rounded pr-2 text-left text-sm hover:underline" :title="blockerText(entry.card) || entry.card.name" @click="$emit('openCard', entry.column.id, entry.card)">{{ entry.card.name }} <span v-if="blockerText(entry.card)" class="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-950">Blocked</span></button>
          <button
            type="button"
            class="rounded-md border border-elevation-3 px-1 text-xs"
            :style="{ gridColumn: `${entry.start + 1} / ${entry.end + 2}`, backgroundColor: entry.card.isDueDateCompleted ? '#86efac' : blockerText(entry.card) ? '#fcd34d' : '#93c5fd', color: '#172554' }"
            :aria-label="`Open ${entry.card.name}, ${entry.from} to ${entry.to}`"
            :title="blockerText(entry.card) || `${entry.column.title} · ${entry.from} to ${entry.to}`"
            @click="$emit('openCard', entry.column.id, entry.card)"
          >{{ entry.start === entry.end ? "•" : "" }}</button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { PhCaretLeft, PhCaretRight, PhChartBarHorizontal } from "@phosphor-icons/vue";
import type { Card, Column } from "@/types/kanban-types";
import { localDateKey } from "@/utils/cardFeatures";
const props = defineProps<{ rows: Array<{ card: Card; column: Column }>; blockers: ReadonlyMap<string, string[]> }>();
defineEmits<{ openCard: [columnId: string, card: Card] }>();

function blockerText(card: Card) {
  const blockers = card.id ? props.blockers.get(card.id) : undefined;
  return blockers?.length ? `Blocked by ${blockers.join(", ")}` : "";
}

const firstOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const month = ref(firstOfMonth(new Date()));
const days = computed(() => new Date(month.value.getFullYear(), month.value.getMonth() + 1, 0).getDate());
const monthTitle = computed(() => month.value.toLocaleDateString(undefined, { month: "long", year: "numeric" }));
const grid = computed(() => ({ gridTemplateColumns: `minmax(11rem, 0.75fr) repeat(${days.value}, minmax(0, 1fr))` }));
function shift(change: number) {
  month.value = new Date(month.value.getFullYear(), month.value.getMonth() + change, 1);
}

const entries = computed(() => {
  const first = localDateKey(month.value);
  const last = `${first.slice(0, 8)}${days.value}`;
  return props.rows.flatMap(({ card, column }) => {
    const due = card.dueDate ? new Date(card.dueDate) : null;
    const dueKey = due && Number.isFinite(due.getTime()) ? localDateKey(due) : undefined;
    const startKey = card.startDate && /^\d{4}-\d{2}-\d{2}$/.test(card.startDate) ? card.startDate : undefined;
    if (!startKey && !dueKey) return [];
    const [from, to] = [startKey ?? dueKey!, dueKey ?? startKey!].sort();
    if (to < first || from > last) return [];
    return [{ card, column, from, to, start: from < first ? 1 : Number(from.slice(-2)), end: to > last ? days.value : Number(to.slice(-2)) }];
  }).sort((a, b) => a.from.localeCompare(b.from));
});
</script>

<style>
.kanri-timeline-row { display: grid; align-items: stretch; }
</style>
