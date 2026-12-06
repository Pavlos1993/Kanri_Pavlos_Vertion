<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div class="text-normal max-w-3xl space-y-4">
    <section v-if="mode === 'archive'" class="manage-panel">
      <h2>Archive</h2>
      <p
        v-if="!archivedLists.length && !archivedCards.length"
        class="text-dim-1"
      >
        No archived items.
      </p>
      <ul class="space-y-2">
        <li v-for="column in archivedLists" :key="column.id" class="manage-row">
          <span>List · {{ column.title }}</span>
          <button
            type="button"
            class="manage-button"
            @click="emit('restoreList', column.id)"
          >
            Restore list
          </button>
        </li>
        <li
          v-for="{ card, column } in archivedCards"
          :key="`${column.id}:${card.id}`"
          class="manage-row"
        >
          <span
            >{{ card.name }}
            <small class="text-dim-1">· {{ column.title }}</small></span
          >
          <button
            type="button"
            class="manage-button"
            @click="emit('restoreCard', column.id, card.id)"
          >
            Restore card
          </button>
        </li>
      </ul>
    </section>
    <section v-else-if="mode === 'templates'" class="manage-panel">
      <h2>Card templates</h2>
      <p v-if="!board.cardTemplates?.length" class="text-dim-1">
        Open a card and select Save as template to get started.
      </p>
      <div v-else class="flex flex-wrap items-center gap-2">
        <span>Add new cards to</span>
        <ThemedPicker
          v-model="targetList"
          :options="
            activeLists.map((column) => ({
              value: column.id,
              label: column.title,
            }))
          "
          :disabled="!activeLists.length"
          label="Add new cards to"
          placeholder="Choose a list"
        />
      </div>
      <ul class="space-y-2">
        <li
          v-for="template in board.cardTemplates || []"
          :key="template.id"
          class="manage-row"
        >
          <span class="min-w-0 break-words">{{ template.name }}</span>
          <div class="flex shrink-0 gap-2">
            <button
              type="button"
              class="manage-button"
              :disabled="!activeLists.some(({ id }) => id === targetList)"
              @click="emit('useTemplate', template, targetList)"
            >
              Create card
            </button>
            <button
              type="button"
              class="manage-button"
              @click="emit('removeTemplate', template.id)"
            >
              Remove
            </button>
          </div>
        </li>
      </ul>
    </section>
    <section v-else class="manage-panel">
      <h2>Custom fields</h2>
      <form class="flex flex-wrap gap-2" @submit.prevent="addField">
        <input
          v-model.trim="newFieldName"
          class="manage-input min-w-36"
          maxlength="80"
          aria-label="Field name"
          placeholder="Field name"
          required
        />
        <ThemedPicker
          :model-value="newFieldKind"
          :options="fieldKinds"
          label="Field type"
          @update:model-value="selectFieldKind"
        />
        <button type="submit" class="manage-button" :disabled="!newFieldName">
          Add field
        </button>
      </form>
      <ul class="space-y-2">
        <li
          v-for="field in board.customFields || []"
          :key="field.id"
          class="manage-row"
        >
          <input
            class="manage-input"
            maxlength="80"
            :value="field.name"
            :aria-label="`Rename ${field.name}`"
            @change="renameField(field, $event)"
          />
          <span class="text-dim-1">{{ field.kind }}</span>
          <button
            type="button"
            class="manage-button"
            @click="emit('removeField', field.id)"
          >
            {{ field.hidden ? "Show field" : "Hide field" }}
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>
<script setup lang="ts">
import type { Board, Card, CustomField } from "@/types/kanban-types";

const props = defineProps<{
  board: Board;
  mode: "archive" | "templates" | "fields";
}>();
const emit = defineEmits<{
  restoreList: [id: string];
  restoreCard: [columnId: string, cardId?: string];
  useTemplate: [template: Card, columnId: string];
  removeTemplate: [cardId?: string];
  addField: [name: string, kind: CustomField["kind"]];
  renameField: [id: string, name: string];
  removeField: [id: string];
}>();

const activeLists = computed(() =>
  props.board.columns.filter((column) => !column.archivedAt)
);
const archivedLists = computed(() =>
  props.board.columns.filter((column) => column.archivedAt)
);
const archivedCards = computed(() =>
  props.board.columns.flatMap((column) =>
    column.cards
      .filter((card) => card.archivedAt)
      .map((card) => ({ column, card }))
  )
);
const targetList = ref("");
watch(
  activeLists,
  (lists) => {
    if (!lists.some(({ id }) => id === targetList.value))
      targetList.value = lists[0]?.id || "";
  },
  { immediate: true }
);

const fieldKinds: Array<{ value: CustomField["kind"]; label: string }> = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "checkbox", label: "Checkbox" },
  { value: "date", label: "Date" },
];
function selectFieldKind(value: string) {
  const match = fieldKinds.find((kind) => kind.value === value);
  if (match) newFieldKind.value = match.value;
}
const newFieldName = ref("");
const newFieldKind = ref<CustomField["kind"]>("text");
function addField() {
  if (newFieldName.value) {
    emit("addField", newFieldName.value, newFieldKind.value);
    newFieldName.value = "";
  }
}
function renameField(field: CustomField, event: Event) {
  const input = event.target as HTMLInputElement;
  const name = input.value.trim();
  if (name) emit("renameField", field.id, name);
  else input.value = field.name;
}
</script>
<style scoped>
.manage-panel {
  background: var(--elevation-1);
  border-color: var(--elevation-3);
  @apply space-y-3 rounded-lg border p-4;
}
.manage-panel h2 {
  @apply text-xl font-semibold;
}
.manage-row {
  border-color: var(--elevation-3);
  @apply flex flex-wrap items-center justify-between gap-2 border-t pt-2;
}
.manage-button {
  background: var(--elevation-3);
  @apply rounded px-2 py-1 text-sm disabled:opacity-50;
}
.manage-button:hover {
  background: var(--elevation-2);
}
.manage-input {
  background: var(--elevation-3);
  color: var(--text);
  @apply rounded px-2 py-1;
}
</style>
