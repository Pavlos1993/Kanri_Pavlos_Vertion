<template>
  <KanbanCardEditorPanel title="Status history" @toggle="expanded = $event">
    <div class="status-history grid gap-2 text-sm">
      <div>
        <p class="font-medium">{{ column.title }}</p>
        <p class="text-dim-1 text-xs">{{ currentAt ? formatColumnDuration(now - currentAt) + " in this column" : "Entry time unavailable" }}</p>
      </div>
      <ol v-if="rows.length" class="max-h-56 overflow-auto">
        <li v-for="row in rows" :key="row.key" class="status-visit flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
          <div class="min-w-0">
            <p class="break-words">{{ row.title }}</p>
            <time class="text-dim-1 text-xs" :datetime="row.at">{{ dateFormat.format(new Date(row.at)) }}</time>
          </div>
          <span v-if="row.duration" class="text-dim-1 text-xs">{{ row.duration }}</span>
        </li>
      </ol>
    </div>
  </KanbanCardEditorPanel>
</template>

<script setup lang="ts">
import type { Card, Column } from "@/types/kanban-types";
import { cardColumnHistory, formatColumnDuration } from "@/utils/cardStatusHistory";

const props = defineProps<{ card: Card; column: Column }>();
const expanded = ref(false);
const now = ref(Date.now());
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const history = computed(() => cardColumnHistory(props.card, props.column));
const currentAt = computed(() => {
  const latest = history.value.at(-1);
  return latest?.columnId === props.column.id ? Date.parse(latest.at) : undefined;
});
const rows = computed(() => history.value.map((visit, index) => {
  const following = history.value[index + 1];
  return { ...visit, key: index, duration: following
    ? formatColumnDuration(Date.parse(following.at) - Date.parse(visit.at)) : undefined };
}).reverse());

watch(expanded, (open, _, onCleanup) => {
  if (!open) return;
  now.value = Date.now();
  const interval = setInterval(() => { now.value = Date.now(); }, 30_000);
  onCleanup(() => clearInterval(interval));
});
</script>

<style scoped>
.status-visit { border-top: 1px solid var(--elevation-3); }
</style>
