<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div class="space-y-4 pb-4 pr-6">
    <details class="feature-section">
      <summary>Card actions</summary>
      <div class="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          class="feature-button"
          @click="emit('saveTemplate')"
        >
          Save as template
        </button>
        <button type="button" class="feature-button" @click="emit('archive')">
          Archive card
        </button>
        <button v-if="trelloLinked" type="button" class="feature-button" :disabled="card.trelloDelete" @click="queueCardDeletion">
          {{ card.trelloDelete ? "Deletion queued" : "Delete card in both apps" }}
        </button>
      </div>
    </details>

    <details class="feature-section">
      <summary>
        Attachments
        {{ card.attachments?.length ? `(${card.attachments.length})` : "" }}
      </summary>
      <ul class="mt-2 space-y-1">
        <li
          v-for="attachment in card.attachments || []"
          :key="attachment.id"
          class="flex flex-wrap items-start gap-2 rounded-md p-1"
        >
          <KanbanCardImagePreview :file="attachment" @open="openAttachment(attachment)" />
          <button
            type="button"
            class="min-w-0 flex-1 break-all text-left underline"
            @click="openAttachment(attachment)"
          >
            {{ attachment.name }}
          </button>
          <button v-if="trelloLinked && attachment.kind === 'file' && (attachment.trelloPreview || /\.(jpe?g|png|gif|webp)$/i.test(attachment.name))"
            type="button" class="feature-button"
            @click="emit('change', { trelloCoverRequest: attachment.id }, 'attachment', attachment.name)">
            Set cover
          </button>
          <button
            type="button"
            class="feature-button"
            :aria-label="`Remove ${attachment.name}`"
            @click="removeAttachment(attachment.id)"
          >
            Remove
          </button>
          <button v-if="trelloLinked" type="button" class="feature-button" :disabled="attachment.trelloDelete"
            @click="queueAttachmentDeletion(attachment)">
            {{ attachment.trelloDelete ? "Deletion queued" : "Delete in both apps" }}
          </button>
        </li>
      </ul>
      <button v-if="trelloLinked && (card.trelloCoverAttachmentId || card.trelloCoverRequest)"
        type="button" class="feature-button mt-2" @click="emit('change', { trelloCoverRequest: null }, 'attachment')">
        Clear Trello cover
      </button>
      <button
        type="button"
        class="feature-button mt-2"
        :disabled="pickingFile"
        @click="addFile"
      >
        Attach file
      </button>
      <form class="mt-2 flex flex-wrap gap-2" @submit.prevent="addLink">
        <input
          v-model.trim="linkUrl"
          class="feature-input min-w-48 flex-1"
          type="url"
          aria-label="Web address"
          placeholder="https://…"
          required
        />
        <button type="submit" class="feature-button">Attach link</button>
      </form>
      <p v-if="attachmentError" role="alert" class="mt-2 text-sm">
        {{ attachmentError }}
      </p>
    </details>

    <details v-if="fields.length" class="feature-section">
      <summary>Custom fields</summary>
      <div class="mt-2 grid gap-2">
        <label
          v-for="field in fields"
          :key="field.id"
          class="flex flex-wrap items-center justify-between gap-2"
        >
          <span>{{ field.name }}</span>
          <input
            v-if="field.kind === 'checkbox'"
            type="checkbox"
            class="size-4"
            :checked="fieldValue(field.id) === true"
            @change="updateField(field, $event)"
          />
          <select v-else-if="field.kind === 'select'" class="feature-input" :value="fieldValue(field.id) ?? ''"
            @change="updateField(field, $event)">
            <option value="">None</option>
            <option v-for="option in field.options" :key="option.id" :value="option.id">{{ option.text }}</option>
          </select>
          <input
            v-else
            :type="field.kind"
            :step="field.kind === 'number' ? 'any' : undefined"
            class="feature-input"
            :value="fieldValue(field.id) ?? ''"
            @change="updateField(field, $event)"
          />
        </label>
      </div>
    </details>

    <details class="feature-section">
      <summary>Reminders and repeat</summary>
      <div class="mt-2 flex flex-col gap-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>Deadline reminder</span>
          <ThemedPicker
            :model-value="
              card.reminderMinutes === undefined
                ? 'board'
                : card.reminderMinutes === null ? 'off' : String(card.reminderMinutes)
            "
            :options="reminderOptions"
            label="Deadline reminder"
            @update:model-value="updateReminder"
          />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>Repeat</span>
          <ThemedPicker
            :model-value="card.repeat?.interval ?? 'off'"
            :options="repeatOptions"
            label="Repeat"
            @update:model-value="updateRepeat"
          />
        </div>
        <label
          v-if="card.repeat"
          class="flex flex-wrap items-center justify-between gap-2"
        >
          <span>Next copy</span>
          <input
            type="datetime-local"
            class="feature-input"
            required
            :value="nextRepeatLocal"
            @change="updateRepeatDate"
          />
        </label>
        <p class="text-dim-1 text-xs">
          Reminders and repeats run while this board is open.
        </p>
      </div>
    </details>

  </div>
</template>

<script setup lang="ts">
import { openCardAttachment, pickCardFile } from "@/utils/cardAttachments";
import { ask } from "@tauri-apps/plugin-dialog";
import type { Card, CardAttachment, CustomField } from "@/types/kanban-types";
import { generateUniqueID } from "@/utils/idGenerator";
import { localDateKey, nextOccurrence } from "@/utils/cardFeatures";

import { deadlineReminderOptions } from "@/utils/boardNotifications";

type CardDetails = Partial<
  Pick<Card, "attachments" | "fieldValues" | "repeat" | "reminderMinutes" | "trelloCoverRequest" | "trelloDelete">
>;
const props = defineProps<{ card: Card; fields: CustomField[]; trelloLinked?: boolean }>();
const emit = defineEmits<{
  change: [patch: CardDetails, action: string, detail?: string];
  archive: [];
  saveTemplate: [];
}>();

const linkUrl = ref("");
const attachmentError = ref("");
const pickingFile = ref(false);
watch(
  () => props.card.id,
  () => {
    linkUrl.value = "";
    attachmentError.value = "";
  }
);

async function queueCardDeletion() {
  const id = props.card.id;
  if (await ask(`Permanently delete “${props.card.name}” in Kanri and Trello?`, { title: "Delete card" }) &&
      props.card.id === id) emit("change", { trelloDelete: true }, "archived");
}

async function queueAttachmentDeletion(attachment: CardAttachment) {
  const id = props.card.id;
  if (!await ask(`Permanently delete “${attachment.name}” from this card in both apps?`, {
    title: "Delete attachment",
  }) || props.card.id !== id) return;
  const attachments = props.card.attachments?.map((item) => item.id === attachment.id ? { ...item, trelloDelete: true } : item);
  emit("change", { attachments }, "attachment", attachment.name);
}

async function addFile() {
  const cardId = props.card.id;
  pickingFile.value = true;
  attachmentError.value = "";
  try {
    const attachment = await pickCardFile();
    if (attachment && cardId === props.card.id) addAttachment(attachment);
  } catch (error) {
    attachmentError.value = String(error);
  } finally {
    pickingFile.value = false;
  }
}

function addAttachment(attachment: CardAttachment) {
  emit(
    "change",
    { attachments: [...(props.card.attachments || []), attachment] },
    "addedAttachment",
    attachment.name
  );
}

function addLink() {
  attachmentError.value = "";
  try {
    const url = new URL(linkUrl.value);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      throw new Error("Enter an HTTP or HTTPS address without credentials.");
    }
    addAttachment({
      id: generateUniqueID(),
      name: url.href,
      kind: "link",
      url: url.href,
    });
    linkUrl.value = "";
  } catch (error) {
    attachmentError.value =
      error instanceof Error ? error.message : String(error);
  }
}

function removeAttachment(id: string) {
  const attachments = props.card.attachments || [];
  emit(
    "change",
    { attachments: attachments.filter((item) => item.id !== id) },
    "removedAttachment",
    attachments.find((item) => item.id === id)?.name
  );
}

async function openAttachment(attachment: CardAttachment) {
  attachmentError.value = "";
  try {
    await openCardAttachment(attachment);
  } catch (error) {
    attachmentError.value = String(error);
  }
}

function fieldValue(id: string) {
  return props.card.fieldValues && Object.hasOwn(props.card.fieldValues, id)
    ? props.card.fieldValues[id]
    : undefined;
}

function updateField(field: CustomField, event: Event) {
  const input = event.target as HTMLInputElement;
  const values = { ...props.card.fieldValues };
  if (field.kind === "checkbox") values[field.id] = input.checked;
  else if (!input.value) delete values[field.id];
  else if (field.kind === "number") {
    if (!Number.isFinite(input.valueAsNumber)) return;
    values[field.id] = input.valueAsNumber;
  } else values[field.id] = input.value;
  emit("change", { fieldValues: values }, "field", field.name);
}

const reminderOptions = [
  { value: "board", label: "Use board rule" },
  ...deadlineReminderOptions,
];

const repeatOptions = [
  { value: "off", label: "Off" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

function updateReminder(value: string) {
  emit(
    "change",
    { reminderMinutes: value === "board" ? undefined : value === "off" ? null : Number(value) },
    "reminder"
  );
}

function updateRepeat(selected: string) {
  if (selected === "off") {
    emit("change", { repeat: undefined }, "repeat");
    return;
  }
  if (selected !== "daily" && selected !== "weekly" && selected !== "monthly")
    return;
  const due = props.card.dueDate ? new Date(props.card.dueDate) : null;
  const now = new Date();
  const nextAt =
    props.card.repeat?.nextAt ??
    (due && due.getTime() > now.getTime()
      ? due
      : nextOccurrence(now, selected)
    ).toISOString();
  emit("change", { repeat: { interval: selected, nextAt } }, "repeat");
}

const nextRepeatLocal = computed(() => {
  const date = props.card.repeat && new Date(props.card.repeat.nextAt);
  if (!date || !Number.isFinite(date.getTime())) return "";
  const time = [date.getHours(), date.getMinutes()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return `${localDateKey(date)}T${time}`;
});

function updateRepeatDate(event: Event) {
  const date = new Date((event.target as HTMLInputElement).value);
  if (!props.card.repeat || !Number.isFinite(date.getTime())) return;
  emit(
    "change",
    {
      repeat: {
        ...props.card.repeat,
        nextAt: date.toISOString(),
        anchorDay: date.getDate(),
      },
    },
    "repeat"
  );
}
</script>

<style scoped>
.feature-section {
  background: var(--elevation-1);
  border-color: var(--elevation-3);
  @apply rounded-md border p-2;
}
summary {
  @apply cursor-pointer font-semibold;
}
.feature-button {
  background: var(--elevation-3);
  color: var(--text);
  @apply rounded px-2 py-1 text-sm;
}
.feature-button:hover {
  background: var(--elevation-2);
}
.feature-input {
  background: var(--elevation-3);
  color: var(--text);
  @apply rounded px-2 py-1;
}
</style>
