<template>
  <section class="kanri-desktop-panel bg-elevation-1 max-w-2xl p-4">
    <h2 class="text-xl font-semibold">List celebrations</h2>
    <p class="text-dim-1 mt-1 text-sm">Choose what plays when a card is moved into each list.</p>
    <p v-if="!columns.length" class="text-dim-1 mt-4 text-sm">Add a list to set up a celebration.</p>
    <ul v-else class="mt-4">
      <li v-for="column in columns" :key="column.id" class="border-elevation-3 flex flex-wrap items-center gap-2 border-t py-2">
        <span class="min-w-32 flex-1 break-words">{{ column.title }}</span>
        <ThemedPicker
          :model-value="column.celebration ?? 'off'"
          :options="options"
          :label="`Celebration for ${column.title}`"
          @update:model-value="emit('change', column.id, $event)"
        />
        <button
          type="button"
          class="bg-elevation-2 bg-elevation-3-hover rounded-md px-2 py-1 text-sm disabled:opacity-50"
          :disabled="!column.celebration"
          :aria-label="`Preview celebration for ${column.title}`"
          @click="column.celebration && emit('preview', column.celebration)"
        >Preview</button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { Column, ListCelebration } from "@/types/kanban-types";

defineProps<{ columns: Column[] }>();
const emit = defineEmits<{
  change: [id: string, value: string];
  preview: [value: ListCelebration];
}>();

const options = [
  { value: "off", label: "Off" },
  { value: "fireworks", label: "Fireworks" },
  { value: "confetti", label: "Confetti" },
];
</script>
