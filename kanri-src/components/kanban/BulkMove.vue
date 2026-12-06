<template>
  <section class="kanri-desktop-panel bg-elevation-1 max-w-3xl space-y-3 p-4">
    <h2 class="flex items-center gap-2 text-xl font-semibold"><PhArrowsLeftRight class="size-5" aria-hidden="true" /> Bulk move</h2>
    <div class="flex flex-wrap items-center gap-2">
      <ThemedPicker :options="options" v-model="target" label="Move selected cards to" placeholder="Choose destination list" />
      <button type="button" class="bg-accent text-buttons rounded-md px-2 py-1 disabled:opacity-50" :disabled="!target || !selected.length" @click="move">Move {{ selected.length }} selected</button>
    </div>
    <p v-if="message" role="status" class="text-dim-1 text-sm">{{ message }}</p>
    <div v-for="column in columns" :key="column.id" class="border-t border-elevation-3 pt-2">
      <h3 class="font-semibold">{{ column.title }}</h3>
      <label v-for="card in column.cards.filter((item) => item.id && !item.archivedAt && item.name !== '---')" :key="card.id" class="flex items-center gap-2 py-1">
        <input v-model="selected" type="checkbox" :value="card.id" :disabled="column.id === target" />
        {{ card.name }}
      </label>
    </div>
  </section>
</template>

<script setup lang="ts">
import { PhArrowsLeftRight } from "@phosphor-icons/vue";
import type { Column } from "@/types/kanban-types";
const props = defineProps<{ columns: Column[] }>();
const emit = defineEmits<{ move: [ids: string[], destination: string] }>();
const target = ref("");
const selected = ref<string[]>([]);
const message = ref("");
const options = computed(() => props.columns.map((column) => ({ value: column.id, label: column.title })));

watch(target, (id) => {
  const existing = props.columns.find((column) => column.id === id)?.cards;
  selected.value = selected.value.filter((id) => !existing?.some((card) => card.id === id));
  message.value = "";
});

function move() {
  const count = selected.value.length;
  if (!target.value || !count) return;
  emit("move", selected.value, target.value);
  const title = props.columns.find((column) => column.id === target.value)?.title;
  selected.value = [];
  message.value = `Moved ${count} ${count === 1 ? "card" : "cards"} to ${title}.`;
}
</script>
