<template>
  <details class="rounded-md border border-elevation-3 p-2">
    <summary class="cursor-pointer font-semibold"><PhArrowsLeftRight class="mr-1 inline size-4" aria-hidden="true" /> Move card</summary>
    <div class="mt-2 flex flex-wrap items-center gap-2">
      <ThemedPicker :options="boardOptions" :model-value="destinationBoard" label="Destination board" @update:model-value="selectBoard" />
      <ThemedPicker :options="lists" v-model="destinationList" label="Destination list" placeholder="Choose list" :disabled="!lists.length" />
      <button type="button" class="bg-accent text-buttons rounded-md px-2 py-1 disabled:opacity-50" :disabled="!destinationList" @click="$emit('move', destinationBoard, destinationList)">Move</button>
    </div>
  </details>
</template>

<script setup lang="ts">
import { PhArrowsLeftRight } from "@phosphor-icons/vue";
import type { Board } from "@/types/kanban-types";
const props = defineProps<{ boards: Board[]; boardId: string; columnId: string }>();
defineEmits<{ move: [boardId: string, columnId: string] }>();
const destinationBoard = ref(props.boardId);
const destinationList = ref("");
const boardOptions = computed(() => props.boards.map(({ id, title }) => ({ value: id, label: title })));
const lists = computed(() =>
  (props.boards.find((board) => board.id === destinationBoard.value)?.columns ?? [])
    .filter((column) => !column.archivedAt && (destinationBoard.value !== props.boardId || column.id !== props.columnId))
    .map(({ id, title }) => ({ value: id, label: title }))
);
function selectBoard(id: string) {
  destinationBoard.value = id;
  destinationList.value = "";
}
</script>
