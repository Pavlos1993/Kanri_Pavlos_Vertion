<template>
  <section class="grid gap-3 border-t border-elevation-3 pt-3">
    <h3 class="font-semibold">Card workflow buttons</h3>
    <p class="text-dim-1 text-sm">Create a button to move, assign, set a deadline, or send an agent request from any card.</p>
    <ul v-if="buttons.length" class="grid gap-1">
      <li v-for="button in buttons" :key="button.id" class="bg-elevation-2 flex items-center justify-between gap-2 rounded-md p-2 text-sm">
        <span>{{ button.name }}</span>
        <div class="flex gap-2">
          <button type="button" class="rounded px-2 py-1 hover:underline" :aria-label="`Edit ${button.name}`" @click="edit(button)">Edit</button>
          <button type="button" class="rounded px-2 py-1 hover:underline" :aria-label="`Remove ${button.name}`" @click="emit('remove', button.id)">Remove</button>
        </div>
      </li>
    </ul>
    <button v-if="!editing && buttons.length < 12" type="button" class="bg-elevation-2 justify-self-start rounded px-3 py-1 text-sm"
      @click="edit({ id: '', name: '' })">Add workflow button</button>
    <form v-if="editing" class="grid gap-2 text-sm" @submit.prevent="save">
      <label class="grid gap-1">Button label
        <input v-model.trim="draft.name" maxlength="60" required class="bg-elevation-2 rounded p-2" />
      </label>
      <div class="flex flex-wrap gap-2">
        <ThemedPicker :model-value="draft.listId ?? 'keep'" :options="destinations" label="Move card to"
          @update:model-value="draft.listId = $event === 'keep' ? undefined : $event" />
        <ThemedPicker :model-value="draft.assignee ?? 'keep'" :options="assignees" label="Assign card to"
          @update:model-value="draft.assignee = $event === 'keep' ? undefined : $event as CardWorkflowButton['assignee']" />
      </div>
      <label class="grid gap-1">Deadline in days
        <input v-model="deadline" type="number" step="1" min="0" max="365" placeholder="Leave blank to keep current deadline"
          class="bg-elevation-2 rounded p-2" />
      </label>
      <label class="grid gap-1">Agent instruction
        <textarea v-model.trim="draft.agentInstruction" maxlength="2000" rows="2" placeholder="Optional" class="bg-elevation-2 rounded p-2" />
      </label>
      <div class="flex gap-2">
        <button type="submit" class="bg-accent text-buttons rounded px-3 py-1 disabled:opacity-50" :disabled="!canSave">Save button</button>
        <button type="button" class="rounded px-3 py-1" @click="editing = false">Cancel</button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import type { CardWorkflowButton, Column } from "@/types/kanban-types";

const props = defineProps<{ buttons: CardWorkflowButton[]; columns: Column[] }>();
const emit = defineEmits<{ save: [button: CardWorkflowButton]; remove: [id: string] }>();
const editing = ref(false);
const draft = ref<CardWorkflowButton>({ id: "", name: "" });
const deadline = ref<number | "">("");
const destinations = computed(() => [
  { value: "keep", label: "Keep current list" },
  ...props.columns.map((list) => ({ value: list.id, label: list.title })),
]);
const assignees = [
  { value: "keep", label: "Keep assignees" },
  { value: "me", label: "Assign to me" },
  { value: "agent", label: "Assign to agent" },
  { value: "both", label: "Assign to both" },
  { value: "none", label: "Clear assignees" },
];
const canSave = computed(() => draft.value.name && (draft.value.listId || draft.value.assignee ||
  draft.value.agentInstruction || deadline.value !== ""));

function edit(button: CardWorkflowButton) {
  draft.value = { ...button, listId: props.columns.some(({ id }) => id === button.listId) ? button.listId : undefined };
  deadline.value = button.dueInDays ?? "";
  editing.value = true;
}

function save() {
  if (!canSave.value) return;
  emit("save", { ...draft.value, dueInDays: deadline.value === "" ? undefined : Number(deadline.value) });
  editing.value = false;
}
</script>
