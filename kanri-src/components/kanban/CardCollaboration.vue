<template>
  <div class="space-y-3">
  <details class="card-assignees">
    <summary class="card-assignees-heading flex items-center gap-2 font-semibold">
      <PhUsers class="size-5 shrink-0" aria-hidden="true" />
      <span class="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>Assignees</span>
        <KanbanAssigneeAvatars :assignees="assignees" :agent-name="agentName" />
        <span v-if="assignedTeamNames.length" class="text-dim-1 break-words text-sm font-normal">{{ assignedTeamNames.join(", ") }}</span>
      </span>
      <PhCaretRight class="card-assignees-caret ml-auto size-4 shrink-0" aria-hidden="true" />
    </summary>
    <div class="mt-2 flex flex-wrap gap-3 text-sm">
      <label v-for="person in people" :key="person.id" class="flex items-center gap-2">
        <input type="checkbox" :checked="assignees.includes(person.id)" @change="toggle(person.id, ($event.target as HTMLInputElement).checked)" />
        {{ person.label }}
      </label>
    </div>
    <div v-if="teamMembers.length" class="mt-3 border-t border-elevation-3 pt-2">
      <h3 class="font-medium">Trello team</h3>
      <input v-if="teamMembers.length > 8" v-model="memberQuery" type="search" aria-label="Find a Trello member"
        class="bg-elevation-2 my-2 w-full rounded px-2 py-1 text-sm" placeholder="Find a member…" @keydown.stop />
      <div class="mt-2 grid max-h-52 gap-1 overflow-auto text-sm sm:grid-cols-2">
        <label v-for="member in visibleTeamMembers" :key="member.id" class="flex items-center gap-2 break-all">
          <input type="checkbox" :checked="card.trelloMemberIds?.includes(member.id)"
            @change="toggleMember(member.id, ($event.target as HTMLInputElement).checked)" />
          {{ member.fullName || member.username }}
        </label>
      </div>
      <p v-if="!visibleTeamMembers.length" class="text-dim-1 text-sm">No matching members.</p>
    </div>
  </details>
  <details class="rounded-md border border-elevation-3 p-2">
    <summary class="cursor-pointer font-semibold"><PhChatCircle class="mr-1 inline size-4" aria-hidden="true" /> Comments ({{ comments.length }})</summary>
    <ol v-if="comments.length" class="space-y-2 py-2">
      <li v-for="comment in comments" :key="comment.id" class="border-t border-elevation-3 pt-2 text-sm">
        <div class="flex flex-wrap items-baseline gap-2">
          <span class="font-semibold">{{ comment.failed ? "Kanri" : comment.trelloAuthor ?? (comment.author === "me" ? "Me" : agentName) }}</span>
          <span v-if="comment.request" class="bg-elevation-2 rounded px-2 py-0.5 text-xs" role="status">{{ requestStatus(comment.id) }}</span>
          <time :datetime="comment.at" class="text-dim-1 text-xs">{{ new Date(comment.at).toLocaleString() }}</time>
        </div>
        <KanbanAgentMarkdown v-if="comment.author === 'agent' && !comment.failed" :text="comment.text" />
        <form v-else-if="editing === comment.id" class="space-y-2" @submit.prevent="saveComment(comment.id)">
          <textarea v-model="editedText" maxlength="8000" aria-label="Edit comment"
            class="bg-elevation-2 w-full rounded p-2" rows="2" @keydown.stop />
          <div class="flex gap-2">
            <button type="submit" class="bg-elevation-2 rounded px-2 py-1" :disabled="!editedText.trim()">Save</button>
            <button type="button" class="bg-elevation-2 rounded px-2 py-1" @click="editing = ''">Cancel</button>
          </div>
        </form>
        <p v-else class="whitespace-pre-wrap break-words">{{ comment.text }}</p>
        <div v-if="canEditComment(comment) && editing !== comment.id" class="mt-1 flex gap-2 text-xs">
          <span v-if="comment.trelloDelete" role="status">Waiting to delete from Trello</span>
          <template v-else>
            <button type="button" class="underline" @click="editing = comment.id; editedText = comment.text">Edit</button>
            <button type="button" class="underline" @click="deleteComment(comment.id)">Delete in Kanri and Trello</button>
          </template>
        </div>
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
import { PhCaretRight, PhChatCircle, PhRobot, PhUsers } from "@phosphor-icons/vue";
import { useId } from "vue";
import { ask } from "@tauri-apps/plugin-dialog";
import type { Card, CardAssignee, CardComment, TrelloMember } from "@/types/kanban-types";
import { cardAssignees } from "@/utils/cardAssignees";
const props = withDefaults(defineProps<{ card: Card; agentName: string; active?: boolean; teamMembers?: TrelloMember[]; trelloViewerId?: string }>(), {
  teamMembers: () => [],
});
const emit = defineEmits<{
  assign: [values: CardAssignee[]];
  assignTeam: [ids: string[]];
  comment: [text: string, instruction?: string];
  editComment: [id: string, text?: string];
}>();
const editing = ref("");
const editedText = ref("");
function canEditComment(comment: CardComment) {
  return props.teamMembers.length > 0 && comment.author === "me" && !comment.request && !comment.inReplyTo &&
    (!comment.trelloAuthor || (Boolean(props.trelloViewerId) && comment.trelloAuthorId === props.trelloViewerId));
}
function saveComment(id: string) {
  if (editedText.value.trim()) emit("editComment", id, editedText.value.trim());
  editing.value = "";
}
async function deleteComment(id: string) {
  if (await ask("Permanently delete this comment in Kanri and Trello?", { title: "Delete comment" })) emit("editComment", id);
}
const memberQuery = ref("");
const assignedTeamNames = computed(() => props.teamMembers.filter((member) => props.card.trelloMemberIds?.includes(member.id))
  .map((member) => member.fullName || member.username));
const visibleTeamMembers = computed(() => {
  const query = memberQuery.value.trim().toLocaleLowerCase();
  return props.teamMembers.filter((member) => `${member.fullName} ${member.username ?? ""}`.toLocaleLowerCase().includes(query));
});
function toggleMember(id: string, checked: boolean) {
  const ids = new Set(props.card.trelloMemberIds ?? []);
  if (checked) ids.add(id);
  else ids.delete(id);
  emit("assignTeam", [...ids].sort());
}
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
const assignees = computed(() => props.teamMembers.length ? props.card.assignees ?? [] : cardAssignees(props.card));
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


<style scoped>
.card-assignees { border: 1px solid var(--desktop-edge); border-radius: 0.5rem; padding: 0.55rem 0.65rem; }
.card-assignees-heading { cursor: pointer; list-style: none; }
.card-assignees-heading::-webkit-details-marker { display: none; }
.card-assignees[open] .card-assignees-caret { transform: rotate(90deg); }
.card-assignees-heading:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
</style>
