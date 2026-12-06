<template>
  <main class="planner">
    <header class="planner-heading">
      <div>
        <NuxtLink to="/" class="planner-back">Home</NuxtLink>
        <h1>Plan a board</h1>
        <p>Describe your project, then review and edit the board before creating it.</p>
      </div>
    </header>

    <div v-if="saveError" class="planner-message" role="alert">{{ saveError }}</div>

    <div class="planner-layout">
      <section class="planner-pane" aria-labelledby="planner-chat">
        <h2 id="planner-chat">Project chat</h2>
        <ol v-if="messages.length" class="planner-messages" aria-label="Conversation">
          <li v-for="(message, index) in messages" :key="index">
            <strong>{{ message.role === "user" ? "You" : "Agent" }}</strong>
            <p>{{ message.text }}</p>
          </li>
        </ol>
        <p v-else class="planner-message">Start with the goal, the work involved, and any dates you already know.</p>

        <p v-if="busy" role="status" class="planner-message">The agent is working on your draft…</p>
        <div v-if="error" class="planner-message" role="alert">
          {{ error }} <button type="button" class="planner-button" :disabled="busy || saving" @click="requestDraft">Retry</button>
        </div>

        <form class="planner-form" @submit.prevent="send">
          <label for="project-brief">{{ messages.length ? "Message" : "Project brief" }}</label>
          <textarea id="project-brief" v-model="input" rows="4" maxlength="4000" :disabled="busy || saving" placeholder="I’m planning a website launch…" />
          <fieldset class="planner-git" :disabled="saving">
            <legend>Git repository</legend>
            <GitHistoryOptions v-model="gitHistory" :suggested="suggestGitHistory" />
          </fieldset>
          <p>Kanri sends this conversation and draft to {{ providerLabel }}.</p>
          <button type="submit" class="planner-button" :disabled="!input.trim() || busy || saving">Send</button>
        </form>
      </section>

      <section class="planner-pane" aria-labelledby="planner-preview">
        <div class="planner-preview-header">
          <h2 id="planner-preview">Board preview</h2>
          <button type="button" class="planner-primary" :disabled="!validDraft || busy || saving || pickingBackground" @click="createBoard">
            {{ saving ? "Creating…" : "Create board" }}
          </button>
        </div>
        <button v-if="!background" type="button" class="planner-button" :disabled="saving || pickingBackground" @click="chooseBackground">Use your own image</button>
        <PlannerBackground :background="background" :busy="saving || pickingBackground" @replace="chooseBackground" @remove="background = null" @error="backgroundError = $event" />
        <p v-if="backgroundError" class="planner-message" role="alert">{{ backgroundError }}</p>
        <p v-if="!draft" class="planner-message">Your draft will appear here after the agent has enough information.</p>
        <fieldset v-else :disabled="busy || saving" class="planner-preview">
          <legend class="sr-only">Edit the board draft</legend>
          <label>
            Board name
            <input v-model="draft.title" maxlength="160" />
          </label>
          <div v-for="(column, columnIndex) in draft.columns" :key="columnIndex" class="planner-list">
            <div class="planner-row">
              <label>
                List name
                <input v-model="column.title" maxlength="100" />
              </label>
              <button type="button" class="planner-button" :disabled="draft.columns.length <= 1" :aria-label="`Remove list ${column.title}`" @click="draft.columns.splice(columnIndex, 1)">Remove list</button>
            </div>
            <details v-for="(card, cardIndex) in column.cards" :key="cardIndex" class="planner-card">
              <summary>{{ card.title || "Untitled card" }}</summary>
              <label>
                Card title
                <input v-model="card.title" maxlength="160" />
              </label>
              <label>
                Description
                <textarea v-model="card.description" maxlength="1500" rows="3" />
              </label>
              <label>
                Checklist items, one per line
                <textarea :value="card.checklist.join('\n')" rows="3" @change="setChecklist(card, $event)" />
              </label>
              <label>
                Due date
                <input type="date" :value="card.dueDate ?? ''" @change="card.dueDate = ($event.target as HTMLInputElement).value || null" />
              </label>
              <button type="button" class="planner-button" :aria-label="`Remove card ${card.title}`" @click="column.cards.splice(cardIndex, 1)">Remove card</button>
            </details>
            <button type="button" class="planner-button" :disabled="cardCount >= 40" @click="column.cards.push({ title: '', description: '', checklist: [], dueDate: null })">Add card</button>
          </div>
          <button type="button" class="planner-button" :disabled="draft.columns.length >= 8" @click="draft.columns.push({ title: '', cards: [] })">Add list</button>
          <p v-if="!validDraft" class="planner-message">Enter a name for the board and a title for each list and card.</p>
        </fieldset>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { savedAgentProvider } from "@/utils/agentProvider";
import { useTauriStore } from "@/stores/tauriStore";
import type { Board, BackgroundSettings, GitHistorySettings } from "@/types/kanban-types";
import { boardDraftSchema, draftToBoard, plannerReplySchema, type BoardDraft, type DraftCard } from "@/utils/boardPlanner";
import { generateUniqueID } from "@/utils/idGenerator";

type Message = { role: "user" | "assistant"; text: string };

const store = useTauriStore().store;
const router = useRouter();
const messages = useState<Message[]>("planner-messages", () => []);
const draft = useState<BoardDraft | null>("planner-draft", () => null);
const input = useState("planner-input", () => "");
const busy = useState("planner-busy", () => false);
const saving = useState("planner-saving", () => false);
const error = useState("planner-error", () => "");
const saveError = useState("planner-save-error", () => "");
const pendingBoardId = useState<string | null>("planner-pending-board-id", () => null);
const background = useState<BackgroundSettings | null>("planner-background", () => null);
const pickingBackground = ref(false);
const backgroundError = ref("");
const gitHistory = useState<GitHistorySettings | undefined>("planner-git-history", () => undefined);
const suggestGitHistory = useState("planner-suggest-git-history", () => false);
const providerLabel = ref("your signed-in Codex agent");
const labels = { codex: "your signed-in Codex agent", openai: "OpenAI", claude: "Claude" };
onMounted(async () => { try { providerLabel.value = labels[(await savedAgentProvider()).kind]; } catch { /* use initial label */ } });

async function chooseBackground() {
  if (pickingBackground.value) return;
  pickingBackground.value = true;
  backgroundError.value = "";
  try {
    const src = await open({ multiple: false, filters: [{ name: "Images", extensions: ["jpg", "jpeg", "png", "webp", "gif"] }] });
    if (typeof src === "string") background.value = { src, brightness: "65%", blur: "0px" };
  } catch {
    backgroundError.value = "Could not open the image picker.";
  } finally {
    pickingBackground.value = false;
  }
}

const validDraft = computed(() => boardDraftSchema.safeParse(draft.value).success);
const cardCount = computed(() => draft.value?.columns.reduce((total, column) => total + column.cards.length, 0) ?? 0);

function setChecklist(card: DraftCard, event: Event) {
  const input = event.target as HTMLTextAreaElement;
  card.checklist = input.value.split(/\r?\n/).map((line) => line.trim().slice(0, 250)).filter(Boolean).slice(0, 12);
  input.value = card.checklist.join("\n");
}

function send() {
  const text = input.value.trim();
  if (!text || busy.value || saving.value) return;
  messages.value.push({ role: "user", text });
  input.value = "";
  void requestDraft();
}

async function requestDraft() {
  if (busy.value || saving.value || messages.value.at(-1)?.role !== "user") return;
  busy.value = true;
  error.value = "";
  try {
    const provider = await savedAgentProvider();
    providerLabel.value = labels[provider.kind];
    const reply = plannerReplySchema.safeParse(await invoke("plan_board", {
      provider,
      requestId: generateUniqueID(),
      conversation: {
        messages: messages.value.slice(-12).map(({ role, text }) => ({ role, text: text.slice(0, 4000) })),
        draft: draft.value,
      },
    }));
    if (!reply.success) {
      error.value = "The agent returned an invalid draft. Try again or send a more specific request.";
      return;
    }
    messages.value.push({ role: "assistant", text: reply.data.reply });
    if (reply.data.draft) {
      draft.value = reply.data.draft;
      suggestGitHistory.value = reply.data.suggestGitHistory ?? false;
    }
  } catch (reason) {
    error.value = typeof reason === "string" ? reason : "Could not reach the planning agent. Try again.";
  } finally {
    busy.value = false;
  }
}

async function createBoard() {
  if (!draft.value || !validDraft.value || busy.value || saving.value || pickingBackground.value) return;
  saving.value = true;
  saveError.value = "";
  try {
    const id = pendingBoardId.value ?? generateUniqueID();
    pendingBoardId.value = id;
    const board = draftToBoard(draft.value, id);
    if (background.value) board.background = background.value;
    if (gitHistory.value) board.gitHistory = gitHistory.value;
    const saved = await store.get<Board[]>("boards") ?? [];
    const existing = saved.findIndex((entry) => entry.id === id);
    const next = [...saved];
    if (existing < 0) next.push(board);
    else next[existing] = board;
    await store.set("boards", next);
    await store.save();
    pendingBoardId.value = null;
    draft.value = null;
    messages.value = [];
    background.value = null;
    backgroundError.value = "";
    gitHistory.value = undefined;
    suggestGitHistory.value = false;
    input.value = "";
    error.value = "";
    if (router.currentRoute.value.path === "/plan") await router.push(`/kanban/${board.id}`);
  } catch {
    saveError.value = "Could not save the board. Try Create board again.";
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
/* Hallmark · genre: modern-minimal · scope: app · theme: existing Kanri tokens · signature: chat beside editable draft */
/* Critique: the preview gets wider than the chat so the board stays the working surface. */
.planner { max-width: 76rem; margin-inline: auto; padding: 1.5rem; }
.planner-heading { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 1rem; margin-bottom: 1.25rem; }
.planner h1 { font-size: 1.8rem; font-weight: 650; min-width: 0; overflow-wrap: break-word; text-wrap: balance; }
.planner h2 { font-size: 1.1rem; font-weight: 650; margin-bottom: 0.65rem; }
.planner-heading p, .planner-form p, .planner-message, .planner-back { color: var(--text-dim-1); font-size: 0.875rem; }
.planner-back:hover { text-decoration: underline; }
.planner-layout { display: grid; grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr); gap: 1rem; align-items: start; }
.planner-pane { padding: 1rem; border: 1px solid var(--desktop-edge); border-radius: 0.85rem; background: var(--elevation-1); min-width: 0; }
.planner-messages { display: grid; gap: 0.75rem; max-height: 23rem; overflow: auto; }
.planner-messages li { padding-bottom: 0.55rem; border-bottom: 1px solid var(--desktop-edge); }
.planner-messages p { white-space: pre-wrap; overflow-wrap: anywhere; }
.planner-git { min-width: 0; border-top: 1px solid var(--desktop-edge); }
.planner-git legend { font-size: 0.875rem; padding-inline-end: 0.5rem; }
.planner-form, .planner-preview { display: grid; gap: 0.65rem; margin-top: 0.75rem; }
.planner label { display: grid; gap: 0.25rem; font-size: 0.875rem; min-width: 0; }
.planner :is(input:not([type="checkbox"]), textarea) { width: 100%; padding: 0.45rem 0.6rem; border: 1px solid var(--desktop-edge); border-radius: 0.45rem; background: var(--elevation-2); color: var(--text); }
.planner-preview-header { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.planner-preview-header { justify-content: space-between; margin-bottom: 0.6rem; }
.planner-preview-header h2 { margin: 0; }
.planner-list { border-top: 1px solid var(--desktop-edge); padding-top: 0.65rem; }
.planner-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.5rem; align-items: end; }
.planner-card { border-bottom: 1px solid var(--desktop-edge); padding: 0.5rem 0; }
.planner-card summary { cursor: pointer; overflow-wrap: anywhere; }
.planner-card label { margin-top: 0.5rem; }
.planner-button, .planner-primary { justify-self: start; min-height: 2.2rem; padding: 0.35rem 0.7rem; border-radius: 0.45rem; font-size: 0.875rem; font-weight: 550; }
.planner-button { background: var(--elevation-2); }
.planner-button:hover:not(:disabled) { background: var(--elevation-3); }
.planner-primary { background: var(--accent); color: var(--text-buttons); white-space: nowrap; }
.planner :is(.planner-button, .planner-primary):disabled { background: var(--elevation-2); color: var(--text-dim-2); cursor: not-allowed; }
.planner :is(button, input, textarea, a, summary):focus-visible {
  outline: 2px solid var(--kanri-focus-light);
  outline-offset: 2px;
  box-shadow: 0 0 0 4px var(--kanri-focus-dark);
}
.planner :is(.planner-button, .planner-primary):active:not(:disabled) { box-shadow: inset 0 0 0 2px var(--desktop-edge); }
.planner-list > button, .planner-card > button { margin-top: 0.5rem; }
.planner-message { margin-block: 0.5rem; }
@media (max-width: 55rem) {
  .planner-layout { grid-template-columns: minmax(0, 1fr); }
  .planner { padding: 1rem; }
}
</style>
