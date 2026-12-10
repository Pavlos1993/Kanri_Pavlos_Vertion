<template>
  <main class="kanri-page kanri-page-readable planner">
    <header class="planner-heading">
      <div>
        <NuxtLink to="/" class="planner-back">Home</NuxtLink>
        <h1>Plan a board</h1>
        <p>Describe your project, then review and edit the board before creating it.</p>
      </div>
    </header>

    <div v-if="saveError" class="planner-message" role="alert">{{ saveError }}</div>

    <div class="planner-layout">
      <section class="planner-pane planner-chat" aria-labelledby="planner-chat">
        <h2 id="planner-chat">Project chat</h2>
        <div class="planner-thread">
          <div ref="transcript" class="planner-transcript" role="log" aria-label="Conversation" tabindex="0" @scroll.passive="updateScrollPosition">
            <ol v-if="messages.length" class="planner-messages">
              <li v-for="(message, index) in messages" :key="index" :class="['planner-bubble', { 'planner-bubble-own': message.role === 'user' }]">
                <strong>{{ message.role === "user" ? "You" : "Agent" }}</strong>
                <details v-if="message.role === 'user' && message.text.length > 1500" class="planner-long-message">
                  <summary>{{ message.text.slice(0, 180) }}… <span>Show full message</span></summary>
                  <p>{{ message.text }}</p>
                </details>
                <p v-else>{{ message.text }}</p>
              </li>
            </ol>
            <p v-else class="planner-message">Start with the goal, the work involved, and any dates you already know.</p>

            <p v-if="busy" role="status" class="planner-message">Agent is thinking…</p>
            <div v-if="error" class="planner-message" role="alert">
              {{ error }}
              <div v-if="messages.at(-1)?.role === 'user'" class="planner-form-actions">
                <button type="button" class="planner-button" :disabled="busy || saving || pickingSources" @click="requestDraft">Retry</button>
                <button type="button" class="planner-button" :disabled="busy || saving" @click="editLastMessage">Edit last message</button>
              </div>
            </div>
          </div>
          <button v-if="!atLatest" type="button" class="planner-button planner-jump" @click="jumpToLatest">Jump to latest</button>
        </div>

        <details class="planner-options" @toggle="keepLatestVisible">
          <summary>
            Board options
            <span v-if="suggestMap && !mapEnabled" class="planner-message"> — Map suggested</span>
            <span v-else-if="suggestGitHistory && !gitHistory" class="planner-message"> — Git history suggested</span>
          </summary>
          <fieldset class="planner-git" :disabled="saving || pickingBackground">
            <legend>Optional views and background</legend>
            <GitHistoryOptions v-model="gitHistory" :suggested="suggestGitHistory" />
            <label class="planner-map-option"><input v-model="mapEnabled" type="checkbox" /> Add a Map view</label>
            <button v-if="!background" type="button" class="planner-button" @click="chooseBackground">Use your own image</button>
            <PlannerBackground :background="background" :busy="saving || pickingBackground" @replace="chooseBackground" @remove="removeBackground" @error="backgroundError = $event" />
            <p v-if="backgroundError" class="planner-message" role="alert">{{ backgroundError }}</p>
          </fieldset>
        </details>

        <form class="planner-form" @submit.prevent="send">
          <label for="project-brief">{{ messages.length ? "Message" : "Project brief" }}</label>
          <div class="planner-compose">
            <textarea id="project-brief" ref="composer" v-model="input" rows="3" :disabled="saving || busy"
              aria-describedby="planner-budget" :aria-invalid="(overBudget || overImageBudget) || undefined"
              :placeholder="messages.length ? 'Reply to the agent…' : 'Paste a project brief or attach reference files…'" />
            <button type="submit" class="planner-primary"
              :disabled="!canSend || overBudget || overImageBudget || busy || saving || pickingSources">Send</button>
          </div>
          <div class="planner-form-actions">
            <button type="button" class="planner-button" :disabled="busy || saving || pickingSources || sources.length >= plannerSourceLimit"
              @click="pickSources">{{ pickingSources ? "Reading files…" : "Attach files" }}</button>
            <VoiceInput :disabled="saving || busy" @transcript="appendVoiceInput" />
          </div>
          <ul v-if="sources.length" class="planner-sources" aria-label="Attached reference files">
            <li v-for="(file, index) in sources" :key="index">
              <span :title="file.name">{{ file.name }}<small v-if="file.imageId"> · Image</small></span>
              <button type="button" class="planner-button" :aria-label="`Remove ${file.name}`" :disabled="busy || saving"
                @click="removeSource(index)">Remove</button>
            </li>
          </ul>
          <p v-if="sourceError" role="alert" class="planner-file-error">{{ sourceError }}</p>
          <p id="planner-budget" :class="{ 'planner-file-error': overBudget }">
            {{ budgetText }} <span v-if="omittedHistory">Earlier turns may be left out to fit.</span>
          </p>
          <p v-if="imageBytes" :class="{ 'planner-file-error': overImageBudget }">{{ imageBudgetText }}</p>
          <p>Attach PDF, Excel, CSV, text, or images. Sending shares the conversation, draft, extracted text, and attached images with {{ providerLabel }}.</p>
        </form>
      </section>

      <section class="planner-pane planner-board-preview" aria-labelledby="planner-preview">
        <div class="planner-preview-header">
          <h2 id="planner-preview">Board preview</h2>
          <button type="button" class="planner-primary" :disabled="!validDraft || busy || saving || pickingBackground" @click="createBoard">
            {{ saving ? "Creating…" : "Create board" }}
          </button>
        </div>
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
              <button type="button" class="planner-button" :disabled="draft.columns.length <= 1" :aria-label="`Remove list ${column.title}`" @click="removeDraftColumn(columnIndex)">Remove list</button>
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
          <section v-if="draft.linkedCardRules?.length" class="planner-list space-y-3">
            <h2>Linked-card rules</h2>
            <p class="planner-message">Review the rules before creating the board. Remove any rule you do not want to enable.</p>
            <details v-for="(rule, index) in draft.linkedCardRules" :key="index" class="planner-card" open>
              <summary>{{ draft.columns[rule.sourceListIndex]?.title }} → {{ draft.columns[rule.destinationListIndex]?.title }}</summary>
              <label>Template name <input v-model="rule.template.title" maxlength="160" /></label>
              <label>Checklist items, one per line
                <textarea :value="rule.template.checklist.join('\n')" rows="4" @change="setChecklist(rule.template, $event)" />
              </label>
              <button type="button" class="planner-button" @click="draft.linkedCardRules.splice(index, 1)">Remove rule</button>
            </details>
          </section>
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
import { plannerConversation, plannerImageLimit, plannerRequestLimit, plannerSourceLimit, type PlannerMessage, type PlannerSource } from "@/utils/plannerBrief";

const store = useTauriStore().store;
const router = useRouter();
const messages = useState<PlannerMessage[]>("planner-messages", () => []);
const draft = useState<BoardDraft | null>("planner-draft", () => null);
const input = useState("planner-input", () => "");
const sources = useState<PlannerSource[]>("planner-sources", () => []);
const pickingSources = ref(false);
const sourceError = ref("");
const lastDraftInput = useState("planner-last-draft-input", () => "");
const busy = useState("planner-busy", () => false);
const saving = useState("planner-saving", () => false);
const error = useState("planner-error", () => "");
const saveError = useState("planner-save-error", () => "");
const pendingBoardId = useState<string | null>("planner-pending-board-id", () => null);
const background = useState<BackgroundSettings | null>("planner-background", () => null);
const pickingBackground = ref(false);
const backgroundError = ref("");
const gitHistory = useState<GitHistorySettings | undefined>("planner-git-history", () => undefined);
const mapEnabled = useState("planner-map-enabled", () => false);
const suggestMap = useState("planner-suggest-map", () => false);
const suggestGitHistory = useState("planner-suggest-git-history", () => false);
const transcript = ref<HTMLElement>();
const composer = ref<HTMLTextAreaElement>();
const atLatest = ref(true);
const providerLabel = ref("your signed-in Codex agent");
const labels = { codex: "your signed-in Codex agent", openai: "OpenAI", claude: "Claude" };
onMounted(async () => {
  jumpToLatest();
  try { providerLabel.value = labels[(await savedAgentProvider()).kind]; } catch { /* use initial label */ }
});

const attachmentOnlyPrompt = "Use the attached reference files to draft the project board.";
const canSend = computed(() => Boolean(input.value.trim() || sources.value.length));
const pendingText = computed(() => input.value.trim() || (sources.value.length ? attachmentOnlyPrompt : ""));
const budget = computed(() => {
  const turns = pendingText.value ? [...messages.value, { role: "user" as const, text: pendingText.value }] : messages.value;
  return plannerConversation(turns, draft.value, sources.value);
});
const overBudget = computed(() => budget.value.bytes > plannerRequestLimit);
const imageBytes = computed(() => sources.value.reduce((sum, file) => sum + (file.imageBytes ?? 0), 0));
const overImageBudget = computed(() => imageBytes.value > plannerImageLimit);
const imageBudgetText = computed(() => {
  const size = (imageBytes.value / 1_000_000).toLocaleString(undefined, { maximumFractionDigits: 2 });
  return `${size} / 5 MB images${overImageBudget.value ? ". Remove or resize an image." : "."}`;
});
const omittedHistory = computed(() => budget.value.omitted > 0);
const budgetText = computed(() => {
  const kb = Math.ceil(budget.value.bytes / 1000).toLocaleString();
  return overBudget.value
    ? `${kb} / 800 KB. Shorten this brief or remove a file before sending.`
    : `${kb} / 800 KB Brewlane request budget. Your selected model may have a lower limit.`;
});

async function pickSources() {
  if (busy.value || saving.value || pickingSources.value || sources.value.length >= plannerSourceLimit) return;
  pickingSources.value = true;
  sourceError.value = "";
  try {
    const selection = await invoke<{ sources: PlannerSource[]; errors: string[] }>("pick_planner_sources", {
      remaining: plannerSourceLimit - sources.value.length,
    });
    for (const source of selection.sources) {
      if (source.imageId || !sources.value.some((entry) => entry.name === source.name && entry.text === source.text)) {
        sources.value.push(source);
      }
    }
    sourceError.value = selection.errors.join("\n");
  } catch (reason) {
    sourceError.value = typeof reason === "string" ? reason : "Could not read the selected files.";
  } finally {
    pickingSources.value = false;
  }
}

function clearImages(files: readonly PlannerSource[]) {
  const ids = files.flatMap((file) => file.imageId ? [file.imageId] : []);
  if (ids.length) void invoke("remove_planner_images", { ids }).catch(() => {});
}

function removeSource(index: number) {
  clearImages(sources.value.splice(index, 1));
}

function updateScrollPosition() {
  const panel = transcript.value;
  if (panel) atLatest.value = panel.scrollHeight - panel.clientHeight - panel.scrollTop <= 24;
}

function jumpToLatest() {
  const panel = transcript.value;
  if (panel) panel.scrollTop = panel.scrollHeight;
  atLatest.value = true;
}

function keepLatestVisible() {
  if (atLatest.value) jumpToLatest();
  else updateScrollPosition();
}

watch([() => messages.value.length, busy, error, suggestGitHistory], keepLatestVisible, { flush: "post" });

function removeBackground() {
  background.value = null;
  backgroundError.value = "";
}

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

function appendVoiceInput(text: string) {
  input.value = [input.value.trim(), text].filter(Boolean).join(" ");
  composer.value?.focus({ preventScroll: true });
}

function send() {
  const text = pendingText.value;
  if (!text || overBudget.value || overImageBudget.value || busy.value || saving.value || pickingSources.value) return;
  lastDraftInput.value = input.value;
  atLatest.value = true;
  messages.value.push({ role: "user", text });
  input.value = "";
  composer.value?.focus({ preventScroll: true });
  void requestDraft();
}

function editLastMessage() {
  if (busy.value || saving.value || messages.value.at(-1)?.role !== "user") return;
  messages.value.pop();
  input.value = lastDraftInput.value;
  error.value = "";
  void nextTick(() => composer.value?.focus({ preventScroll: true }));
}

async function requestDraft() {
  if (busy.value || saving.value || pickingSources.value || messages.value.at(-1)?.role !== "user") return;
  const { conversation, bytes } = plannerConversation(messages.value, draft.value, sources.value);
  if (overImageBudget.value) {
    error.value = "The images exceed 5 MB combined. Remove or resize a file, then retry.";
    return;
  }
  if (bytes > plannerRequestLimit) {
    error.value = "This request exceeds 800 KB. Edit the last message or remove an attachment, then retry.";
    return;
  }
  busy.value = true;
  error.value = "";
  try {
    const provider = await savedAgentProvider();
    providerLabel.value = labels[provider.kind];
    const reply = plannerReplySchema.safeParse(await invoke("plan_board", {
      provider,
      requestId: generateUniqueID(),
      conversation,
    }));
    if (!reply.success) {
      error.value = "The agent returned an invalid draft. Try again or send a more specific request.";
      return;
    }
    messages.value.push({ role: "assistant", text: reply.data.reply });
    suggestMap.value = reply.data.suggestMap ?? false;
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

function removeDraftColumn(index: number) {
  const current = draft.value;
  if (!current) return;
  current.columns.splice(index, 1);
  current.linkedCardRules = current.linkedCardRules?.filter((rule) =>
    rule.sourceListIndex !== index && rule.destinationListIndex !== index).map((rule) => ({
      ...rule,
      sourceListIndex: rule.sourceListIndex > index ? rule.sourceListIndex - 1 : rule.sourceListIndex,
      destinationListIndex: rule.destinationListIndex > index ? rule.destinationListIndex - 1 : rule.destinationListIndex,
    }));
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
    if (mapEnabled.value) board.mapEnabled = true;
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
    suggestMap.value = false;
    mapEnabled.value = false;
    input.value = "";
    clearImages(sources.value);
    sources.value = [];
    sourceError.value = "";
    lastDraftInput.value = "";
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
.planner-heading { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 1rem; margin-bottom: 1.25rem; }
.planner h1 { font-size: 1.8rem; font-weight: 650; min-width: 0; overflow-wrap: break-word; text-wrap: balance; }
.planner h2 { font-size: 1.1rem; font-weight: 650; margin-bottom: 0.65rem; }
.planner-heading p, .planner-form p, .planner-message, .planner-back { color: var(--text-dim-1); font-size: 0.875rem; }
.planner-back:hover { text-decoration: underline; }
.planner-layout { display: grid; grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr); gap: 1rem; align-items: start; }
.planner-pane { padding: 1rem; border: 1px solid var(--desktop-edge); border-radius: 0.85rem; background: var(--elevation-1); min-width: 0; }
.planner-chat {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto auto;
  height: clamp(28rem, calc(100dvh - 9rem), 54rem);
}
.planner-board-preview { max-height: clamp(28rem, calc(100dvh - 9rem), 54rem); overflow: auto; }
.planner-thread { position: relative; min-height: 0; }
.planner-transcript { height: 100%; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; padding: 0.25rem 0.5rem 1rem 0.25rem; }
.planner-messages { display: grid; gap: 0.65rem; }
.planner-bubble { justify-self: start; max-width: 90%; min-width: 0; padding: 0.55rem 0.75rem; background: var(--elevation-2); border-radius: 0.75rem; }
.planner-bubble-own { justify-self: end; background: var(--elevation-3); }
.planner-bubble strong { font-size: 0.75rem; color: var(--text-dim-1); }
.planner-bubble p { white-space: pre-wrap; overflow-wrap: anywhere; }
.planner-jump { position: absolute; inset-block-end: 0.5rem; inset-inline-end: 1.15rem; border: 1px solid var(--desktop-edge); }
.planner-options { border-top: 1px solid var(--desktop-edge); padding: 0.35rem 0; }
.planner-options > summary { cursor: pointer; font-size: 0.875rem; padding-block: 0.35rem; }
.planner-git { min-width: 0; max-height: min(13rem, 26dvh); overflow: auto; }
.planner .planner-map-option { display: flex; align-items: center; gap: 0.4rem; margin-block-end: 0.55rem; }
.planner-git legend { font-size: 0.75rem; color: var(--text-dim-1); }
.planner-form, .planner-preview { display: grid; gap: 0.65rem; margin-top: 0.75rem; }
.planner-form { margin-top: 0; padding-top: 0.55rem; border-top: 1px solid var(--desktop-edge); }
.planner-compose { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.5rem; align-items: end; }
.planner-compose textarea { resize: vertical; max-block-size: 15rem; }
.planner-form { max-height: 48dvh; overflow-y: auto; }
.planner-form-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.planner-sources { display: grid; gap: 0.3rem; max-height: 6rem; overflow: auto; }
.planner-sources li { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; min-width: 0; }
.planner-sources li span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.planner-file-error { white-space: pre-line; font-weight: 600; }
.planner-long-message summary { overflow-wrap: anywhere; cursor: pointer; }
.planner-long-message summary span { text-decoration: underline; }
.planner-long-message p { max-height: 14rem; overflow: auto; }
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
.planner :is(button, input, textarea, a, summary, .planner-transcript):focus-visible {
  outline: 2px solid var(--kanri-focus-light);
  outline-offset: 2px;
  box-shadow: 0 0 0 4px var(--kanri-focus-dark);
}
.planner :is(.planner-button, .planner-primary):active:not(:disabled) { box-shadow: inset 0 0 0 2px var(--desktop-edge); }
.planner-list > button, .planner-card > button { margin-top: 0.5rem; }
.planner-message { margin-block: 0.5rem; }
@media (max-width: 55rem) {
  .planner-layout { grid-template-columns: minmax(0, 1fr); }
  .planner-board-preview { max-height: none; overflow: visible; }
}
</style>
