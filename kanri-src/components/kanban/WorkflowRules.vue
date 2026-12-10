<template>
  <section class="kanri-desktop-panel bg-elevation-1 space-y-5 p-4">
    <h2 class="flex items-center gap-2 text-xl font-semibold"><PhFlowArrow class="size-5" aria-hidden="true" /> Workflow rules</h2>
    <label class="flex flex-wrap items-center gap-2 text-sm">
      AI assignee name
      <input :value="board.agentName ?? 'ChatGPT'" maxlength="60" class="bg-elevation-2 rounded p-1.5" @change="$emit('agentName', ($event.target as HTMLInputElement).value)" />
    </label>
    <div class="space-y-2">
      <h3 class="flex items-center gap-2 font-semibold"><PhListChecks class="size-4" aria-hidden="true" /> When all checklist items are checked</h3>
      <label class="flex items-center gap-2">
        <input type="checkbox" :checked="board.workflow?.completeChecklist" @change="$emit('completion', ($event.target as HTMLInputElement).checked)" />
        Mark the card complete
      </label>
      <div class="flex flex-wrap items-center gap-3">
        <span>Move the card to</span>
        <ThemedPicker :options="destinations" :model-value="board.workflow?.checklistDestination ?? 'off'" label="Checklist completion destination" @update:model-value="$emit('destination', $event)" />
      </div>
    </div>
    <div class="space-y-2 border-t border-elevation-3 pt-3">
      <h3 class="font-semibold">When a card is marked complete</h3>
      <div class="flex flex-wrap items-center gap-3">
        <span>Move the card to</span>
        <ThemedPicker :options="destinations" :model-value="board.workflow?.completionDestination ?? 'off'" label="Marked complete destination" @update:model-value="$emit('completionDestination', $event)" />
      </div>
    </div>
    <div class="space-y-2 border-t border-elevation-3 pt-3">
      <h3 class="flex items-center gap-2 font-semibold"><PhArrowsLeftRight class="size-4" aria-hidden="true" /> When a card enters a list</h3>
      <p class="text-dim-1 text-sm">Set its start date to today if it doesn't already have one.</p>
      <label v-for="column in columns" :key="column.id" class="flex items-center gap-2">
        <input type="checkbox" :checked="column.startDateOnArrival" @change="$emit('start', column.id, ($event.target as HTMLInputElement).checked)" />
        {{ column.title }}
      </label>
    </div>
    <KanbanLinkedCardRuleEditor :board="board" :columns="columns"
      @save="emit('saveLinkedRule', $event)" @remove="emit('removeLinkedRule', $event)"
      @create-template="emit('createTemplate', $event)" />
    <KanbanCardWorkflowEditor :buttons="board.cardWorkflowButtons ?? []" :columns="columns"
      @save="$emit('saveButton', $event)" @remove="$emit('removeButton', $event)" />
  </section>
</template>

<script setup lang="ts">
import { PhArrowsLeftRight, PhFlowArrow, PhListChecks } from "@phosphor-icons/vue";
import type { Board, Card, CardWorkflowButton, Column, LinkedCardRule } from "@/types/kanban-types";
const props = defineProps<{ board: Board; columns: Column[] }>();
const emit = defineEmits<{
  saveLinkedRule: [rule: LinkedCardRule];
  createTemplate: [template: Card];
  removeLinkedRule: [id: string];
  agentName: [name: string];
  completion: [enabled: boolean];
  destination: [id: string];
  completionDestination: [id: string];
  start: [id: string, enabled: boolean];
  saveButton: [button: CardWorkflowButton];
  removeButton: [id: string];
}>();
const destinations = computed(() => [
  { value: "off", label: "Keep in current list" },
  ...props.columns.map((list) => ({ value: list.id, label: list.title })),
]);
</script>
