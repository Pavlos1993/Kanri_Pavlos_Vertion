<template>
  <section class="recovery mx-auto max-w-4xl rounded-xl border border-elevation-3 bg-elevation-1 p-4 text-normal sm:p-5" aria-labelledby="recovery-heading">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id="recovery-heading" class="flex items-center gap-2 text-xl font-semibold">
          <PhLifebuoy class="size-5" aria-hidden="true" /> Board recovery
        </h2>
        <p class="mt-1 text-sm text-dim-1">Restore a saved version as a separate board.</p>
      </div>
      <ThemedPicker v-if="!boardId && boardOptions.length" v-model="selectedBoard" :options="boardOptions" :disabled="saving" label="Board to recover" />
    </div>

    <p v-if="loading" class="recovery-empty" role="status">Loading saved versions…</p>
    <p v-else-if="loadError" class="recovery-empty" role="alert">Could not load saved versions.</p>
    <p v-else-if="!versions.length" class="recovery-empty">{{ boardId ? "Saved versions appear as this board changes." : "Saved versions appear as boards change." }}</p>
    <div v-else class="recovery-browser">
      <div class="recovery-versions">
        <h3 class="text-sm font-semibold">Saved versions</h3>
        <ul class="mt-2 grid gap-1">
          <li v-for="(version, index) in versions" :key="index">
            <button type="button" class="recovery-version" :aria-pressed="index === selectedVersion"
              :disabled="saving" @click="selectVersion(index)">
              <time :datetime="version.at" class="font-medium">{{ dateFormat.format(new Date(version.at)) }}</time>
              <span class="text-xs text-dim-1">{{ reasonLabel(version.reason) }}</span>
            </button>
          </li>
        </ul>
      </div>

      <div v-if="preview" class="recovery-preview">
        <h3 class="break-words font-semibold">{{ preview.board.title }}</h3>
        <p class="mt-1 text-sm text-dim-1">
          {{ preview.board.columns.length }} {{ preview.board.columns.length === 1 ? 'list' : 'lists' }},
          {{ cardCount }} {{ cardCount === 1 ? 'card' : 'cards' }}
        </p>
        <ul class="recovery-lists mt-3 text-sm">
          <li v-for="column in preview.board.columns" :key="column.id" class="border-b border-elevation-3 py-2 last:border-b-0">
            <details>
              <summary class="cursor-pointer rounded-sm">
                {{ column.title }} <span class="text-dim-1">({{ column.cards.length }})</span>
              </summary>
              <ul class="space-y-1 py-2 pl-4 text-dim-1">
                <li v-for="(card, index) in column.cards" :key="index">{{ card.name }}</li>
                <li v-if="!column.cards.length">Empty list</li>
              </ul>
            </details>
          </li>
        </ul>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <NuxtLink v-if="restored" class="recovery-action" :to="`/kanban/${restored.id}`">Open restored board</NuxtLink>
          <button v-else type="button" class="recovery-action" :disabled="saving" @click="restore(preview)">
            <PhCopy class="size-4" aria-hidden="true" /> {{ saving ? 'Restoring…' : 'Restore as copy' }}
          </button>
          <p v-if="message" class="text-sm text-dim-1" role="status">{{ message }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { PhCopy, PhLifebuoy } from "@phosphor-icons/vue";
import type { Board } from "@/types/kanban-types";
import { snapshotKey, type BoardSnapshot } from "@/utils/boardRecovery";
import { generateUniqueID } from "@/utils/idGenerator";

const props = defineProps<{ boardId?: string }>();
const emit = defineEmits<{ restored: [board: Board] }>();
const store = useTauriStore().store;
const history = shallowRef<BoardSnapshot[]>([]);
const restored = shallowRef<Board>();
const saving = ref(false);
const loading = ref(true);
const loadError = ref(false);
const message = ref("");
const selectedBoard = ref(props.boardId ?? "");
const selectedVersion = ref(0);
const boardOptions = computed(() => {
  const unique = new Map<string, string>();
  for (const { board } of history.value) {
    if (!unique.has(board.id)) unique.set(board.id, board.title);
  }
  return [...unique].map(([value, label]) => ({ value, label }));
});
const versions = computed(() => history.value.filter(({ board }) => board.id === selectedBoard.value));
const preview = computed(() => versions.value[selectedVersion.value]);
const cardCount = computed(() => preview.value?.board.columns.reduce((sum, column) => sum + column.cards.length, 0) ?? 0);
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

onMounted(async () => {
  try {
    history.value = await store.get(snapshotKey) ?? [];
    selectedBoard.value = props.boardId ?? boardOptions.value[0]?.value ?? "";
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
});
watch(selectedBoard, () => selectVersion(0));

function selectVersion(index: number) {
  selectedVersion.value = index;
  restored.value = undefined;
  message.value = "";
}

function reasonLabel(reason: BoardSnapshot["reason"]) {
  if (reason === "deleted") return "Before board deletion";
  if (reason === "checkpoint") return "Before a major change";
  return "Automatic snapshot";
}

async function restore(snapshot: BoardSnapshot) {
  saving.value = true;
  message.value = "";
  try {
    const copy = JSON.parse(JSON.stringify(snapshot.board)) as Board;
    copy.id = generateUniqueID();
    copy.title += " (restored)";
    copy.lastEdited = new Date().toISOString();
    delete copy.agentJobResults;
    delete copy.handledAgentReplies;
    delete copy.trelloMembers;
    delete copy.trelloViewerId;
    for (const column of copy.columns) {
      for (const card of column.cards) {
        delete card.trelloDelete;
        delete card.trelloCoverRequest;
        for (const attachment of card.attachments ?? []) delete attachment.trelloDelete;
        for (const comment of card.comments ?? []) delete comment.trelloDelete;
      }
    }
    delete copy.trelloBackgroundRequest;
    await store.appendBoard(copy);
    emit("restored", copy);
    if (preview.value === snapshot) {
      restored.value = copy;
      message.value = "Restored as a copy.";
    }
  } catch {
    message.value = "Could not restore this version. Try again.";
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
/* Hallmark · app screen: board recovery · theme: Kanri · v2.0.0 */
/* A version rail keeps selection distinct from the board preview. */
.recovery-empty { margin-top: 1rem; padding: 1rem 0; border-top: 1px solid var(--elevation-3); color: var(--text-dim-1); }
.recovery-browser { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 1rem; margin-top: 1rem; border-top: 1px solid var(--elevation-3); padding-top: 1rem; }
.recovery-versions { max-height: 23rem; overflow: auto; padding: .25rem; }
.recovery-version { display: grid; width: 100%; gap: .125rem; padding: .5rem; border-radius: .5rem; text-align: left; font-size: .875rem; }
.recovery-version:hover, .recovery-version[aria-pressed="true"] { background: var(--elevation-2); }
.recovery-version[aria-pressed="true"] { box-shadow: inset 2px 0 var(--accent); }
.recovery-lists { max-height: 16rem; overflow: auto; overflow-wrap: anywhere; }
.recovery-action { display: inline-flex; align-items: center; gap: .375rem; background: var(--elevation-2); border-radius: .5rem; padding: .5rem .75rem; font-weight: 600; }
.recovery-action:hover { background: var(--elevation-3); }
.recovery :is(button, a):active { background: var(--elevation-1); }
.recovery button:disabled { background: var(--elevation-1); color: var(--text-dim-1); cursor: not-allowed; }
.recovery :is(button, summary, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 640px) {
  .recovery-browser { grid-template-columns: minmax(0, 1fr); }
  .recovery-versions { max-height: 10rem; }
}
</style>
