<template>
  <div class="space-y-3">
  <details class="rounded-md border border-elevation-3 p-2">
    <summary class="cursor-pointer font-semibold">
      <PhUsers class="mr-1 inline size-4" aria-hidden="true" /> Assignees
      <KanbanAssigneeAvatars class="ml-1 align-middle" :assignees="assignees" :agent-name="agentName" />
    </summary>
    <div class="mt-2 flex flex-wrap gap-3 text-sm">
      <label v-for="person in people" :key="person.id" class="flex items-center gap-2">
        <input type="checkbox" :checked="assignees.includes(person.id)" @change="toggle(person.id, ($event.target as HTMLInputElement).checked)" />
        {{ person.label }}
      </label>
    </div>
  </details>
  <details class="rounded-md border border-elevation-3 p-2">
    <summary class="cursor-pointer font-semibold"><PhChatCircle class="mr-1 inline size-4" aria-hidden="true" /> Comments ({{ comments.length }})</summary>
    <ol v-if="comments.length" class="space-y-2 py-2">
      <li v-for="comment in comments" :key="comment.id" class="border-t border-elevation-3 pt-2 text-sm">
        <div class="flex flex-wrap items-baseline gap-2">
          <span class="font-semibold">{{ comment.failed ? "Kanri" : comment.author === "me" ? "Me" : agentName }}</span>
          <span v-if="comment.request" class="bg-elevation-2 rounded px-2 py-0.5 text-xs" role="status">{{ requestStatus(comment.id) }}</span>
          <time :datetime="comment.at" class="text-dim-1 text-xs">{{ new Date(comment.at).toLocaleString() }}</time>
        </div>
        <KanbanAgentMarkdown v-if="comment.author === 'agent' && !comment.failed" :text="comment.text" />
        <p v-else class="whitespace-pre-wrap break-words">{{ comment.text }}</p>
      </li>
    </ol>
    <form class="mt-2 flex flex-col items-start gap-2" @submit.prevent="post">
      <div class="relative w-full">
        <textarea
          ref="editor"
          v-model="draft"
          aria-label="Write a comment"
          :aria-controls="showMention ? pickerId : undefined"
          :aria-describedby="instruction ? disclosureId : undefined"
          rows="2"
          maxlength="8000"
          class="bg-elevation-2 w-full rounded-md p-2 text-sm"
          placeholder="Write a comment or type @ to ask the agent…"
          @input="updateMention"
          @click="updateMention"
          @keyup.left="updateMention"
          @keyup.right="updateMention"
          @keydown="handleMentionKeys"
        />
        <div v-if="showMention" :id="pickerId" class="bg-elevation-1 border-elevation-3 absolute bottom-full z-10 mb-1 w-full rounded-md border p-1 shadow-lg">
          <button type="button" class="bg-elevation-2-hover flex w-full items-center gap-2 rounded p-2 text-left text-sm" @mousedown.prevent @click="insertMention">
            <PhRobot class="size-4" aria-hidden="true" /> @{{ agentName }}
          </button>
        </div>
      </div>
      <VoiceInput v-if="active" @transcript="appendVoiceMention" />
      <p v-if="instruction" :id="disclosureId" class="text-dim-1 text-xs">
        Sends this request, the card's text, and recent comments to your configured agent. Bulk requests also include board card titles. Replies appear here and in the board's notification bell.
      </p>
      <div class="flex items-center gap-2">
        <button type="button" class="bg-elevation-2 bg-elevation-3-hover rounded-md px-2 py-1 text-sm" aria-label="Mention an agent" @click="openMention">@ Mention</button>
        <button type="submit" class="bg-accent text-buttons rounded-md px-2 py-1 text-sm disabled:opacity-50" :disabled="!draft.trim() || (hasMention && !instruction)">
          {{ hasMention ? `Send to ${agentName}` : "Post comment" }}
        </button>
      </div>
    </form>
  </details>
  </div>
</template>

<script setup lang="ts">
import { PhChatCircle, PhRobot, PhUsers } from "@phosphor-icons/vue";
import { useId } from "vue";
import type { Card, CardAssignee } from "@/types/kanban-types";
import { cardAssignees } from "@/utils/cardAssignees";
const props = defineProps<{ card: Card; agentName: string; active?: boolean }>();
const emit = defineEmits<{ assign: [values: CardAssignee[]]; comment: [text: string, instruction?: string] }>();
const draft = ref("");
const editor = ref<HTMLTextAreaElement>();
const cursor = ref(0);
const dismissed = ref(false);
const pickerId = useId();
const disclosureId = useId();
const mention = computed(() => {
  const match = /(?:^|\s)@([^\s@]*)$/.exec(draft.value.slice(0, cursor.value));
  if (!match || !props.agentName.toLowerCase().startsWith(match[1].toLowerCase())) return null;
  return { start: cursor.value - match[1].length - 1, end: cursor.value };
});
const showMention = computed(() => !dismissed.value && Boolean(mention.value));
const mentionPattern = computed(() => {
  const name = props.agentName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\s)@${name}(?=$|\\s|[,:.!?])`, "i");
});
const hasMention = computed(() => mentionPattern.value.test(draft.value));
const instruction = computed(() => hasMention.value ? draft.value.replace(mentionPattern.value, "$1").trim() : "");

function updateMention() {
  cursor.value = editor.value?.selectionStart ?? draft.value.length;
  dismissed.value = false;
}

function openMention() {
  const input = editor.value;
  if (!input) return;
  if (showMention.value) {
    input.focus();
    return;
  }
  const start = input.selectionStart ?? draft.value.length;
  const before = draft.value.slice(0, start);
  const token = before && !/\s$/.test(before) ? " @" : "@";
  draft.value = before + token + draft.value.slice(input.selectionEnd ?? start);
  cursor.value = start + token.length;
  dismissed.value = false;
  void nextTick(() => {
    input.focus();
    input.setSelectionRange(cursor.value, cursor.value);
  });
}

function insertMention() {
  if (!mention.value) return;
  const { start, end } = mention.value;
  const token = `@${props.agentName} `;
  draft.value = draft.value.slice(0, start) + token + draft.value.slice(end);
  dismissed.value = true;
  void nextTick(() => {
    editor.value?.focus();
    editor.value?.setSelectionRange(start + token.length, start + token.length);
    cursor.value = start + token.length;
  });
}

function handleMentionKeys(event: KeyboardEvent) {
  if (!showMention.value || event.isComposing || event.shiftKey) return;
  if (event.key === "Escape") {
    event.stopPropagation();
    event.preventDefault();
    dismissed.value = true;
  } else if (event.key === "Enter" || event.key === "Tab") {
    event.preventDefault();
    insertMention();
  }
}
const assignees = computed(() => cardAssignees(props.card));
const comments = computed(() => props.card.comments ?? []);
const people = computed<Array<{ id: CardAssignee; label: string }>>(() => [
  { id: "me", label: "Me" }, { id: "agent", label: props.agentName },
]);

function requestStatus(id: string) {
  const result = comments.value.find((item) => item.inReplyTo === id);
  return result ? (result.failed ? "Request failed" : "Agent replied") : "Sent to agent · awaiting reply";
}

function toggle(person: CardAssignee, enabled: boolean) {
  emit("assign", enabled ? [...new Set([...assignees.value, person])] : assignees.value.filter((id) => id !== person));
}
function appendVoiceMention(text: string) {
  const prior = draft.value.trim();
  const mention = hasMention.value ? "" : `@${props.agentName}`;
  draft.value = [mention, prior, text].filter(Boolean).join(" ").slice(0, 8000);
  dismissed.value = true;
  void nextTick(() => editor.value?.focus({ preventScroll: true }));
}

function post() {
  if (!draft.value.trim() || (hasMention.value && !instruction.value)) return;
  emit("comment", draft.value.trim(), instruction.value || undefined);
  draft.value = "";
}
</script>
