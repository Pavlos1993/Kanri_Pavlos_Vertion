<template>
  <section class="kanri-desktop-panel bg-elevation-1 max-w-3xl p-4">
    <h2 class="flex items-center gap-2 text-xl font-semibold">
      <PhClockCounterClockwise class="size-5" aria-hidden="true" /> Activity log
    </h2>
    <p v-if="!entries.length" class="text-dim-1 mt-3 text-sm">No activity recorded yet.</p>
    <ol v-else class="mt-3">
      <li v-for="row in entries.slice(0, limit)" :key="row.key" class="border-t border-elevation-3 py-2 text-sm">
        <div class="flex flex-wrap items-baseline justify-between gap-1">
          <button v-if="!row.column.archivedAt && !row.card.archivedAt" type="button" class="break-words text-left font-semibold hover:underline" @click="$emit('openCard', row.column.id, row.card)">{{ row.card.name }}</button>
          <span v-else class="font-semibold">{{ row.card.name }}</span>
          <time :datetime="row.entry.at" class="text-dim-1 text-xs">{{ new Date(row.entry.at).toLocaleString() }}</time>
        </div>
        <p class="break-words">{{ activityLabels[row.entry.action] || row.entry.action }}<template v-if="row.entry.detail"> · {{ row.entry.detail }}</template></p>
        <p class="text-dim-1 text-xs">{{ row.column.title }}</p>
      </li>
    </ol>
    <button v-if="entries.length > limit" type="button" class="bg-elevation-2 mt-2 rounded-md px-2 py-1 text-sm" @click="limit += 40">Show more</button>
  </section>
</template>

<script setup lang="ts">
import { PhClockCounterClockwise } from "@phosphor-icons/vue";
import type { Card, Column } from "@/types/kanban-types";

const props = defineProps<{ columns: Column[] }>();
defineEmits<{ openCard: [columnId: string, card: Card] }>();
const limit = ref(40);
const entries = computed(() => props.columns.flatMap((column) =>
  column.cards.flatMap((card, cardIndex) => (card.activity ?? []).map((entry, index) => ({
    column, card, entry, key: JSON.stringify([column.id, card.id ?? cardIndex, index]),
  })))
).sort((a, b) => Date.parse(b.entry.at) - Date.parse(a.entry.at)));

const activityLabels: Record<string, string> = {
  assignment: "Assignees changed",
  comment: "Comment posted",
  created: "Card created",
  duplicated: "Card duplicated",
  archived: "Card archived",
  restored: "Card restored",
  title: "Title changed",
  description: "Description edited",
  color: "Color changed",
  planning: "Planning changed",
  deadline: "Deadline changed",
  complete: "Marked complete",
  reopened: "Reopened",
  tags: "Labels updated",
  checklist: "Checklist updated",
  moved: "Moved to list",
  addedAttachment: "Attachment added",
  removedAttachment: "Attachment removed",
  field: "Custom field updated",
  reminder: "Reminder changed",
  repeat: "Repeat schedule changed",
  fromTemplate: "Created from template",
  recurrenceCreated: "Created by repeat schedule",
};
</script>
