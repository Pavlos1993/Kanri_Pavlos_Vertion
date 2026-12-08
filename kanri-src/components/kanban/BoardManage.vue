<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div class="text-normal w-full min-w-0 space-y-4">
    <section v-if="mode === 'archive'" class="manage-panel">
      <h2>Archive</h2>
      <p class="text-dim-1 text-sm">Cards and lists are removed {{ archiveRetentionDays }} days after they were archived. Deleting here removes the Brewlane copy.</p>
      <p
        v-if="!archivedLists.length && !archivedCards.length"
        class="text-dim-1"
      >
        No archived items.
      </p>
      <ul class="space-y-2">
        <li v-for="column in archivedLists" :key="column.id" class="manage-row">
          <div class="manage-item">
            <span>{{ column.title }}</span>
            <small class="text-dim-1">Archived list</small>
          </div>
          <div class="manage-actions">
            <button type="button" class="manage-button" @click="emit('restoreList', column.id)">Restore list</button>
            <button type="button" class="manage-button manage-delete" @click="pendingDelete = { columnId: column.id, name: column.title }">Delete permanently</button>
          </div>
        </li>
        <li v-for="{ card, column } in archivedCards" :key="`${column.id}:${card.id}`" class="manage-row">
          <div class="manage-item">
            <span>{{ card.name }}</span>
            <small class="text-dim-1">{{ column.title }}</small>
          </div>
          <div class="manage-actions">
            <button type="button" class="manage-button" @click="emit('restoreCard', column.id, card.id)">Restore card</button>
            <button v-if="card.id" type="button" class="manage-button manage-delete" @click="pendingDelete = { columnId: column.id, cardId: card.id, name: card.name }">Delete permanently</button>
          </div>
        </li>
      </ul>
      <Teleport to=".default-layout">
        <Modal v-show="pendingDelete" :active="Boolean(pendingDelete)" manage-focus labelled-by="archive-delete-title" @closeModal="pendingDelete = null">
          <template #content>
            <div class="manage-confirm">
              <h2 id="archive-delete-title" class="text-xl font-semibold">Delete permanently?</h2>
              <p>Remove “{{ pendingDelete?.name }}”{{ pendingDelete?.cardId ? "" : " and all its cards" }} from this board? This cannot be undone. Older versions may be available in Board recovery.</p>
              <div class="manage-actions justify-end">
                <button type="button" class="manage-button" @click="pendingDelete = null">Cancel</button>
                <button type="button" class="manage-button manage-delete" @click="confirmDelete">Delete permanently</button>
              </div>
            </div>
          </template>
        </Modal>
      </Teleport>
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
import { archiveRetentionDays } from "@/utils/boardArchive";

const props = defineProps<{
  board: Board;
  mode: "archive" | "templates" | "fields";
}>();
const emit = defineEmits<{
  restoreList: [id: string];
  restoreCard: [columnId: string, cardId?: string];
  deleteArchived: [columnId: string, cardId?: string];
  useTemplate: [template: Card, columnId: string];
  removeTemplate: [cardId?: string];
  addField: [name: string, kind: CustomField["kind"]];
  renameField: [id: string, name: string];
  removeField: [id: string];
}>();

const pendingDelete = ref<{ columnId: string; cardId?: string; name: string } | null>(null);
function confirmDelete() {
  const target = pendingDelete.value;
  if (!target) return;
  pendingDelete.value = null;
  emit("deleteArchived", target.columnId, target.cardId);
}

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
  @apply min-h-8 rounded px-2 py-1 text-sm disabled:opacity-50;
}
.manage-button:hover {
  background: var(--elevation-2);
}
.manage-item {
  display: grid;
  flex: 1 1 12rem;
  min-width: 0;
  overflow-wrap: anywhere;
}
.manage-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.manage-delete {
  border: 1px solid var(--desktop-edge);
  font-weight: 600;
}
.manage-confirm {
  display: grid;
  gap: 0.75rem;
  width: min(27rem, calc(100dvw - 4.5rem));
  overflow-wrap: anywhere;
}
.manage-button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.manage-input {
  max-width: 100%;
  background: var(--elevation-3);
  color: var(--text);
  @apply rounded px-2 py-1;
}
</style>
