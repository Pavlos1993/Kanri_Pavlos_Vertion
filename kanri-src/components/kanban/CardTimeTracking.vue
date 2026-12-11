<template>
  <KanbanCardEditorPanel title="Time tracking" @toggle="expanded = $event">
    <div class="time-tracking grid gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>{{ formatLoggedTime(total) }}</strong>
          <span class="text-dim-1 text-sm"> logged</span>
          <p v-if="card.timerStartedAt" class="text-dim-1 text-sm">Timer running {{ formatLoggedTime(elapsed) }}</p>
        </div>
        <button type="button" class="time-control" @click="toggleTimer">
          {{ card.timerStartedAt ? "Stop timer" : "Start timer" }}
        </button>
      </div>
      <div class="flex flex-wrap items-end gap-2">
        <label class="flex min-w-0 flex-col gap-1 text-sm">
          Minutes worked
          <input v-model.number="minutes" type="number" step="1" min="1" max="1440"
            class="time-control w-32" @keydown.enter.prevent="logMinutes" />
        </label>
        <button type="button" class="time-control" @click="logMinutes">Log time</button>
      </div>
      <p v-if="error" role="alert" class="text-sm">{{ error }}</p>
      <ul v-if="card.timeEntries?.length" class="time-history max-h-40 overflow-auto text-sm">
        <li v-for="entry in history" :key="entry.id" class="flex items-center justify-between gap-2 py-1.5">
          <time :datetime="entry.loggedAt">{{ dateFormat.format(new Date(entry.loggedAt)) }}</time>
          <span>{{ formatLoggedTime(entry.seconds) }}</span>
        </li>
      </ul>
    </div>
  </KanbanCardEditorPanel>
</template>

<script setup lang="ts">
import type { Card, CardTimeEntry } from "@/types/kanban-types";
import { formatLoggedTime, loggedCardSeconds, runningCardSeconds } from "@/utils/cardTimeTracking";
import { generateUniqueID } from "@/utils/idGenerator";

const props = defineProps<{ card: Card }>();
const emit = defineEmits<{ change: [patch: Partial<Pick<Card, "timeEntries" | "timerStartedAt">>, action: string] }>();
const minutes = ref<number | "">("");
const error = ref("");
const expanded = ref(false);
const now = ref(Date.now());
const total = computed(() => loggedCardSeconds(props.card));
const elapsed = computed(() => runningCardSeconds(props.card, now.value));
const history = computed(() => [...(props.card.timeEntries ?? [])].reverse());
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

watch(() => expanded.value && Boolean(props.card.timerStartedAt), (running, _, onCleanup) => {
  if (!running) return;
  now.value = Date.now();
  const interval = setInterval(() => { now.value = Date.now(); }, 1000);
  onCleanup(() => clearInterval(interval));
});

function entry(seconds: number): CardTimeEntry {
  return { id: generateUniqueID(), seconds, loggedAt: new Date().toISOString() };
}

function toggleTimer() {
  error.value = "";
  now.value = Date.now();
  if (!props.card.timerStartedAt) {
    emit("change", { timerStartedAt: new Date(now.value).toISOString() }, "started timer");
    return;
  }
  const seconds = runningCardSeconds(props.card, now.value);
  emit("change", {
    timerStartedAt: undefined,
    ...(seconds > 0 ? { timeEntries: [...(props.card.timeEntries ?? []), entry(seconds)] } : {}),
  }, "stopped timer");
}

function logMinutes() {
  if (typeof minutes.value !== "number" || !Number.isInteger(minutes.value) || minutes.value < 1 || minutes.value > 1440) {
    error.value = "Enter 1 to 1,440 whole minutes.";
    return;
  }
  emit("change", { timeEntries: [...(props.card.timeEntries ?? []), entry(minutes.value * 60)] }, "logged time");
  minutes.value = "";
  error.value = "";
}
</script>

<style scoped>
/* Hallmark · component: card time tracking · theme: Brewlane · v2.0.0 */
/* Keep the running timer and manual entry available together. */
.time-control { background: var(--elevation-2); border-radius: 0.375rem; padding: 0.375rem 0.625rem; font-size: 0.875rem; }
button.time-control:hover { background: var(--elevation-3); }
.time-control:focus-visible { outline: 2px solid var(--kanri-focus-light); outline-offset: 1px; }
button.time-control:active { transform: translateY(1px); }
.time-history { border-top: 1px solid var(--elevation-3); }
</style>
