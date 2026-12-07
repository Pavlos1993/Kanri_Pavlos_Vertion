<template>
  <section class="recovery mx-auto max-w-3xl rounded-xl border border-elevation-3 bg-elevation-1 p-5 text-normal">
    <h2 class="text-xl font-semibold">Board recovery</h2>
    <p class="mt-1 text-sm text-dim-1">Preview a local snapshot and restore it as a new board.</p>
    <p v-if="message" class="mt-3 text-sm" role="status">{{ message }}</p>
    <NuxtLink v-if="restored" class="recovery-action mt-2 inline-block" :to="`/kanban/${restored.id}`">Open restored board</NuxtLink>
    <ul class="mt-4 divide-y divide-elevation-3">
      <li v-for="(snapshot, index) in snapshots" :key="index" class="py-2">
        <details>
          <summary class="cursor-pointer rounded-md p-2 hover:bg-elevation-2">
            {{ snapshot.board.title }}
            <time :datetime="snapshot.at" class="ml-2 text-sm text-dim-1">{{ formattedDate(snapshot.at) }}</time>
          </summary>
          <ul class="my-2 max-h-56 space-y-2 overflow-auto px-2 text-sm">
            <li v-for="column in snapshot.board.columns" :key="column.id">
              <strong>{{ column.title }}</strong>
              <span class="ml-2 text-dim-1">{{ column.cards.length }} cards</span>
              <ul class="pl-4 text-dim-1">
                <li v-for="(card, cardIndex) in column.cards" :key="cardIndex">{{ card.name }}</li>
              </ul>
            </li>
          </ul>
          <button type="button" class="recovery-action ml-2" :disabled="saving" @click="restore(snapshot)">Restore as copy</button>
        </details>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { Board } from "@/types/kanban-types";
import { snapshotKey, type BoardSnapshot } from "@/utils/boardRecovery";
import { generateUniqueID } from "@/utils/idGenerator";

const props = defineProps<{ boardId?: string }>();
const emit = defineEmits<{ restored: [board: Board] }>();
const store = useTauriStore().store;
const history = shallowRef<BoardSnapshot[]>([]);
const restored = shallowRef<Board>();
const saving = ref(false);
const message = ref("Loading snapshots…");
const snapshots = computed(() => history.value.filter(({ board }) => !props.boardId || board.id === props.boardId));
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const formattedDate = (date: string) => dateFormat.format(new Date(date));

onMounted(async () => {
  try {
    history.value = await store.get(snapshotKey) ?? [];
    message.value = snapshots.value.length ? "" : "Snapshots will appear after changes are saved.";
  } catch {
    message.value = "Could not load snapshots.";
  }
});

async function restore(snapshot: BoardSnapshot) {
  saving.value = true;
  restored.value = undefined;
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
    restored.value = copy;
    emit("restored", copy);
    message.value = `Restored ${copy.title}.`;
  } catch {
    message.value = "Could not restore this snapshot. Try again.";
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
/* Hallmark · component: board recovery · theme: Kanri · v2.0.0 */
/* A disclosure previews the saved board before the copy action. */
.recovery-action {
  border-radius: .5rem;
  padding: .5rem .75rem;
  background: var(--elevation-2);
  font-weight: 600;
}
.recovery-action:hover { background: var(--elevation-3); }
.recovery-action:active { background: var(--elevation-1); }
.recovery-action:disabled { background: var(--elevation-1); color: var(--text-dim-1); cursor: not-allowed; }
.recovery :is(button, summary, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
