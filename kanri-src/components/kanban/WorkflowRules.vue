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
    <div class="space-y-3 border-t border-elevation-3 pt-3">
      <h3 class="font-semibold">Create a linked card when a card enters a list</h3>
      <p class="text-dim-1 text-sm">Each source card runs a rule once. Save a card as a template from Card actions to make it available here.</p>
      <ul class="space-y-2">
        <li v-for="rule in board.linkedCardRules" :key="rule.id" class="flex flex-wrap items-center justify-between gap-2">
          <span>{{ listName(rule.sourceListId) }} → {{ listName(rule.destinationListId) }} · {{ templateName(rule.templateId) }}</span>
          <button type="button" class="bg-elevation-2 rounded px-2 py-1" @click="emit('removeLinkedRule', rule.id)">Remove rule</button>
        </li>
      </ul>
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="addLinkedRule">
        <label class="grid gap-1">
          Trigger list
          <select v-model="sourceListId" class="bg-elevation-2 rounded p-2" required>
            <option disabled value="">Choose list</option>
            <option v-for="column in columns" :key="column.id" :value="column.id">{{ column.title }}</option>
          </select>
        </label>
        <label class="grid gap-1">
          Destination list
          <select v-model="destinationListId" class="bg-elevation-2 rounded p-2" required>
            <option disabled value="">Choose list</option>
            <option v-for="column in columns" :key="column.id" :value="column.id" :disabled="column.id === sourceListId">{{ column.title }}</option>
          </select>
        </label>
        <label class="grid gap-1">
          Card template
          <select v-model="templateId" class="bg-elevation-2 rounded p-2" required>
            <option disabled value="">Choose template</option>
            <option v-for="template in board.cardTemplates" :key="template.id" :value="template.id">{{ template.name }}</option>
          </select>
        </label>
        <button type="submit" class="bg-accent text-buttons rounded px-3 py-2 disabled:opacity-50" :disabled="!canAdd">Add rule</button>
      </form>
    </div>
    <KanbanCardWorkflowEditor :buttons="board.cardWorkflowButtons ?? []" :columns="columns"
      @save="$emit('saveButton', $event)" @remove="$emit('removeButton', $event)" />
  </section>
</template>

<script setup lang="ts">
import { PhArrowsLeftRight, PhFlowArrow, PhListChecks } from "@phosphor-icons/vue";
import type { Board, CardWorkflowButton, Column, LinkedCardRule } from "@/types/kanban-types";
const props = defineProps<{ board: Board; columns: Column[] }>();
const emit = defineEmits<{
  addLinkedRule: [fields: Omit<LinkedCardRule, "id">];
  removeLinkedRule: [id: string];
  agentName: [name: string];
  completion: [enabled: boolean];
  destination: [id: string];
  completionDestination: [id: string];
  start: [id: string, enabled: boolean];
  saveButton: [button: CardWorkflowButton];
  removeButton: [id: string];
}>();
const sourceListId = ref("");
const destinationListId = ref("");
const templateId = ref("");
const canAdd = computed(() => sourceListId.value && destinationListId.value && templateId.value &&
  sourceListId.value !== destinationListId.value && !props.board.linkedCardRules?.some((rule) =>
    rule.sourceListId === sourceListId.value && rule.destinationListId === destinationListId.value && rule.templateId === templateId.value));
const listName = (id: string) => props.columns.find((column) => column.id === id)?.title ?? "Unavailable list";
const templateName = (id: string) => props.board.cardTemplates?.find((template) => template.id === id)?.name ?? "Unavailable template";

function addLinkedRule() {
  if (!canAdd.value) return;
  emit("addLinkedRule", { sourceListId: sourceListId.value, destinationListId: destinationListId.value, templateId: templateId.value });
  sourceListId.value = "";
  destinationListId.value = "";
  templateId.value = "";
}

const destinations = computed(() => [
  { value: "off", label: "Keep in current list" },
  ...props.columns.map((list) => ({ value: list.id, label: list.title })),
]);
</script>
