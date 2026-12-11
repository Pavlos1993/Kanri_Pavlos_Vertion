<template>
  <section class="kanri-desktop-panel timeline bg-elevation-1 p-4">
    <header class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold">Timeline</h2>
        <p class="text-dim-1 text-sm">{{ monthTitle }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label class="timeline-control flex items-center gap-2"><input v-model="groupByColumn" type="checkbox" /> Group by column</label>
        <button type="button" class="timeline-control" aria-label="Previous month" @click="shift(-1)"><PhCaretLeft class="size-4" aria-hidden="true" /></button>
        <button type="button" class="timeline-control" @click="month = firstOfMonth(new Date())">Today</button>
        <button type="button" class="timeline-control" aria-label="Next month" @click="shift(1)"><PhCaretRight class="size-4" aria-hidden="true" /></button>
        <button v-if="projectDeadline" type="button" class="timeline-control" @click="showDeadline">Project deadline {{ formatDay(projectDeadline) }}</button>
      </div>
    </header>
    <p v-if="!entries.length" class="text-dim-1 py-4 text-sm">No dated cards in this month. Add a start or due date to show a card here.</p>
    <div v-if="entries.length || deadlineDay" class="timeline-scroll" tabindex="0" aria-label="Scrollable project schedule">
      <div class="timeline-grid">
        <div class="timeline-label timeline-heading">Card</div>
        <div class="timeline-axis" :style="{ '--day-count': days }">
          <span v-for="day in days" :key="day" :class="{ 'timeline-deadline-day': day === deadlineDay }"
            :title="day === deadlineDay ? 'Project deadline' : undefined">{{ day }}</span>
        </div>
        <div class="timeline-label-column min-w-0">
          <template v-for="row in scheduleRows" :key="row.key">
            <div v-if="row.kind === 'group'" class="timeline-label timeline-group">{{ row.title }}</div>
            <div v-else class="timeline-label timeline-task">
              <button type="button" :title="row.entry.card.name" class="truncate text-left hover:underline"
                @click="$emit('openCard', row.entry.column.id, row.entry.card)">{{ row.entry.card.name }}</button>
              <span v-if="!groupByColumn || blockerText(row.entry.card)" class="text-dim-1 truncate text-xs"
                :title="blockerText(row.entry.card)">{{ blockerText(row.entry.card) || row.entry.column.title }}</span>
            </div>
          </template>
        </div>
        <div class="timeline-chart" :style="{ '--day-count': days }">
          <div v-if="deadlineDay" class="timeline-deadline" :style="{ left: percent(deadlineDay - 0.5) }" aria-hidden="true"></div>
          <div v-for="row in scheduleRows" :key="row.key" class="timeline-lane" :class="{ 'timeline-group-track': row.kind === 'group' }">
            <button v-if="row.kind === 'card'" type="button" class="timeline-bar"
              :class="{ 'timeline-bar-complete': row.entry.card.isDueDateCompleted, 'timeline-bar-blocked': blockerText(row.entry.card) }"
              :style="{ left: percent(row.entry.start - 1), width: percent(row.entry.end - row.entry.start + 1) }"
              :aria-label="`Open ${row.entry.card.name}, ${formatDay(row.entry.from)} to ${formatDay(row.entry.to)}`"
              :title="`${formatDay(row.entry.from)} to ${formatDay(row.entry.to)}`"
              @click="$emit('openCard', row.entry.column.id, row.entry.card)"></button>
          </div>
          <svg v-if="dependencies.length" aria-hidden="true" class="timeline-links"
            :viewBox="`0 0 1000 ${scheduleRows.length * 44}`" preserveAspectRatio="none">
            <path v-for="line in dependencies" :key="line.id" :d="line.path" vector-effect="non-scaling-stroke" />
          </svg>
        </div>
      </div>
    </div>
    <p v-if="loggedSeconds" class="text-dim-1 mt-3 text-sm">Project time logged <strong class="text-normal">{{ formatLoggedTime(loggedSeconds) }}</strong></p>
  </section>
</template>

<script setup lang="ts">
import { PhCaretLeft, PhCaretRight } from "@phosphor-icons/vue";
import type { Card, Column } from "@/types/kanban-types";
import { localDateKey } from "@/utils/cardFeatures";
import { formatLoggedTime } from "@/utils/cardTimeTracking";
const props = defineProps<{
  rows: Array<{ card: Card; column: Column }>;
  blockers: ReadonlyMap<string, string[]>;
  projectDeadline?: string;
  loggedSeconds: number;
}>();
defineEmits<{ openCard: [columnId: string, card: Card] }>();

function blockerText(card: Card) {
  const blockers = card.id ? props.blockers.get(card.id) : undefined;
  return blockers?.length ? `Blocked by ${blockers.join(", ")}` : "";
}

const firstOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const groupByColumn = ref(false);
const month = ref(firstOfMonth(new Date()));
const days = computed(() => new Date(month.value.getFullYear(), month.value.getMonth() + 1, 0).getDate());
const monthTitle = computed(() => month.value.toLocaleDateString(undefined, { month: "long", year: "numeric" }));
const deadlineDay = computed(() => props.projectDeadline?.slice(0, 7) === localDateKey(month.value).slice(0, 7)
  ? Number(props.projectDeadline.slice(8)) : undefined);
const percent = (number: number) => `${number / days.value * 100}%`;
const dayFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
function formatDay(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) ? dayFormat.format(date) : value;
}
function showDeadline() {
  const date = new Date(`${props.projectDeadline}T12:00:00`);
  if (Number.isFinite(date.getTime())) month.value = firstOfMonth(date);
}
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
type TimelineEntry = (typeof entries.value)[number];
type TimelineRow =
  | { kind: "group"; key: string; title: string }
  | { kind: "card"; key: string; entry: TimelineEntry };

const scheduleRows = computed<TimelineRow[]>(() => {
  const cardRow = (entry: TimelineEntry): TimelineRow => ({ kind: "card", entry, key: `card:${entry.card.id}` });
  if (!groupByColumn.value) return entries.value.map(cardRow);

  const groups = new Map<string, TimelineEntry[]>();
  for (const entry of entries.value) {
    const group = groups.get(entry.column.id) ?? [];
    group.push(entry);
    groups.set(entry.column.id, group);
  }
  const rows: TimelineRow[] = [];
  for (const { column } of props.rows) {
    const group = groups.get(column.id);
    if (!group) continue;
    groups.delete(column.id);
    rows.push({ kind: "group", key: `column:${column.id}`, title: column.title }, ...group.map(cardRow));
  }
  return rows;
});

const dependencies = computed(() => {
  const cards = scheduleRows.value.flatMap((row, index) => row.kind === "card" ? [{ entry: row.entry, index }] : []);
  const byId = new Map(cards.map((row) => [row.entry.card.id, row]));
  return cards.flatMap(({ entry, index }) => (entry.card.blockedBy ?? []).flatMap((id) => {
    const source = byId.get(id);
    if (!source || source.index === index) return [];
    const x1 = Math.min(997, source.entry.end / days.value * 1000);
    const x2 = Math.max(3, (entry.start - 1) / days.value * 1000);
    const y1 = source.index * 44 + 22;
    const y2 = index * 44 + 22;
    const elbow = x1 < x2 ? (x1 + x2) / 2 : Math.max(3, x2 - 9);
    return [{ id: JSON.stringify([id, entry.card.id]), path: `M${x1} ${y1} H${elbow} V${y2} H${x2} m-4 -3 l4 3 -4 3` }];
  }));
});
</script>

<style scoped>
/* Hallmark · component: board timeline · theme: Brewlane · v2.0.0 */
/* Keep card names visible as the calendar scrolls. */
.timeline { min-width: 0; }
.timeline-scroll { overflow-x: auto; }
.timeline-grid {
  display: grid;
  grid-template-columns: minmax(10rem, 18%) minmax(40rem, 1fr);
  min-width: 50rem;
}
.timeline-heading, .timeline-label-column { position: sticky; left: 0; z-index: 3; }
.timeline-label { background: var(--elevation-1); padding-inline: 0.5rem; }
.timeline-heading, .timeline-axis { border-bottom: 1px solid var(--elevation-3); font-size: 0.75rem; }
.timeline-heading { padding-block: 0.375rem; }
.timeline-axis { display: grid; grid-template-columns: repeat(var(--day-count), minmax(0, 1fr)); text-align: center; align-items: center; }
.timeline-task, .timeline-lane, .timeline-group { height: 44px; border-bottom: 1px solid var(--elevation-3); }
.timeline-group { display: flex; align-items: center; background: var(--elevation-2); overflow-wrap: anywhere; font-size: 0.875rem; font-weight: 600; }
.timeline-group-track { background: var(--elevation-2); }
.timeline-task { display: flex; flex-direction: column; justify-content: center; font-size: 0.875rem; }
.timeline-chart {
  position: relative;
  background-image: linear-gradient(to right, var(--elevation-3) 1px, transparent 1px);
  background-size: calc(100% / var(--day-count)) 100%;
}
.timeline-lane { position: relative; }
.timeline-bar {
  position: absolute;
  top: 10px;
  height: 24px;
  border: 2px solid var(--elevation-1);
  border-radius: 0.45rem;
  background: var(--accent);
}
.timeline-bar:hover { filter: brightness(1.15); }
.timeline-bar-complete { background: var(--text-dim-1); }
.timeline-bar-blocked { background: var(--elevation-3); border-color: var(--text-dim-1); border-style: dashed; }
.timeline-deadline-day { color: var(--text); background: var(--elevation-3); font-weight: 700; }
.timeline-deadline { position: absolute; inset-block: 0; border-left: 2px dashed var(--text-dim-1); pointer-events: none; }
.timeline-links { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; stroke: var(--text-dim-1); stroke-width: 1.25; fill: none; }
.timeline-control { background: var(--elevation-2); border-radius: 0.375rem; padding: 0.375rem 0.5rem; font-size: 0.875rem; }
.timeline-control:hover { background: var(--elevation-3); }
.timeline :is(button, input, [tabindex]):focus-visible { outline: 2px solid var(--kanri-focus-light); outline-offset: -2px; }
.timeline button:active { transform: translateY(1px); }
</style>
