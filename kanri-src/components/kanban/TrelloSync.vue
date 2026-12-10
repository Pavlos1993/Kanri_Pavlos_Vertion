<template>
  <button
    type="button"
    class="bg-elevation-1 bg-elevation-2-hover min-h-8 rounded-md px-2.5 text-sm"
    aria-haspopup="dialog"
    @click="openPanel"
  >
    Trello {{ link ? (busy ? "· Syncing" : conflicts.length || missingItems.length || link.pending || syncError ? "· Needs attention" : "· Linked") : "" }}
  </button>
  <dialog ref="panel" class="trello-panel bg-elevation-1 text-normal text-sm shadow-lg"
    aria-labelledby="trello-panel-title" @keydown.stop>
    <div class="flex flex-col gap-3">
      <div class="flex items-center justify-between gap-3">
        <h2 id="trello-panel-title" class="text-base font-semibold">Trello sync</h2>
        <button type="button" class="bg-elevation-2 rounded px-2 py-1" @click="panel?.close()">Close</button>
      </div>
      <template v-if="!link">
        <p v-if="!connections.length && !busy">Connect your Trello account from Brewlane’s main page first.</p>
        <form v-else-if="connections.length || pendingCreation" class="flex flex-col gap-3" @submit.prevent="createProject">
          <p>Creates a new private Trello board for this Brewlane project.</p>
          <template v-if="!pendingCreation">
            <label>Trello connection
              <select v-model="connectionId" class="bg-elevation-2 w-full rounded p-2" :disabled="busy" @change="changeConnection" required>
                <option v-for="connection in connections" :key="connection.id" :value="connection.id">{{ connection.name }}</option>
              </select>
            </label>
            <label>New Trello board name
              <input v-model.trim="newTitle" class="bg-elevation-2 w-full rounded p-2" required maxlength="250" />
            </label>
            <label>Trello workspace
              <select v-model="workspaceId" class="bg-elevation-2 w-full rounded p-2" required>
                <option value="" disabled>{{ workspaces.length ? "Select a workspace" : "No workspaces loaded" }}</option>
                <option v-for="workspace in workspaces" :key="workspace.id" :value="workspace.id">{{ workspace.displayName }}</option>
              </select>
            </label>
          </template>
          <button :disabled="busy || blocked || (!pendingCreation && !workspaceId)"
            class="bg-elevation-2 rounded p-2 disabled:opacity-50">
            {{ pendingCreation ? "Check previous creation" : "Create and sync new Trello board" }}
          </button>
        </form>
      </template>
      <template v-else>
        <p>Connection · {{ connectionName(link.connectionId) }}</p>
        <p>Local edits sync shortly after saving. Brewlane checks Trello for updates every 30 seconds while this board is open.</p>
        <details>
          <summary class="cursor-pointer">Board settings</summary>
          <form class="mt-2 flex flex-wrap items-end gap-2" @submit.prevent="changeBackground">
            <label>Trello background
              <select v-model="backgroundChoice" class="bg-elevation-2 block rounded px-2 py-1" required>
                <option value="" disabled>Choose a color</option>
                <option v-for="color in trelloBackgroundColors" :key="color" :value="color">{{ color }}</option>
              </select>
            </label>
            <button type="submit" class="bg-elevation-2 rounded px-2 py-1" :disabled="busy || blocked || !backgroundChoice">Set background</button>
          </form>
          <label class="mt-3 flex items-start gap-2">
            <input type="checkbox" :checked="Boolean(link.shareProjectData)" :disabled="busy" @change="toggleProjectData" />
            Share map pins, routes, and Brewlane workflow settings through this Trello board
          </label>
        </details>
        <div v-if="conflicts.length" class="max-h-64 space-y-3 overflow-auto">
          <fieldset v-for="conflict in conflicts" :key="conflict.id" class="space-y-1">
            <legend class="font-medium">{{ conflict.label }}</legend>
            <label class="block break-words">
              <input v-model="choices[conflict.id]" type="radio" value="local" :name="conflict.id" />
              Brewlane · {{ conflict.display?.local ?? display(conflict.local) }}
            </label>
            <label class="block break-words">
              <input v-model="choices[conflict.id]" type="radio" value="remote" :name="conflict.id" />
              Trello · {{ conflict.display?.remote ?? display(conflict.remote) }}
            </label>
          </fieldset>
        </div>
        <details v-if="missingItems.length" class="max-h-60 overflow-auto">
          <summary class="cursor-pointer">Missing from Trello ({{ missingItems.length }})</summary>
          <ul class="mt-2 space-y-2">
            <li v-for="item in missingItems" :key="item.id" class="flex items-start justify-between gap-2">
              <span class="min-w-0 break-words">{{ item.kind }} · {{ item.title }}</span>
              <button type="button" class="bg-elevation-2 shrink-0 rounded px-2 py-1 text-xs"
                :disabled="busy || blocked" @click="confirmLocalRemoval(item)">Remove local copy</button>
            </li>
          </ul>
        </details>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="bg-elevation-2 rounded px-2 py-1 disabled:opacity-50"
            :disabled="busy || blocked || Boolean(link.pending)" @click="run(false, true)">Sync now</button>
          <button v-if="conflicts.length" type="button" class="bg-elevation-2 rounded px-2 py-1 disabled:opacity-50"
            :disabled="busy || blocked || Boolean(link.pending) || conflicts.some((item) => !choices[item.id])"
            @click="run(true)">Apply choices</button>
          <button v-if="link.pending" type="button" class="bg-elevation-2 rounded px-2 py-1 disabled:opacity-50"
            :disabled="busy" @click="recover">Review interrupted creation</button>
          <button type="button" class="bg-elevation-2 rounded px-2 py-1 disabled:opacity-50"
            :disabled="busy" @click="disconnect">Disconnect</button>
        </div>
      </template>
      <p v-if="status" role="status" class="break-words">{{ status }}</p>
    </div>
  </dialog>
</template>

<script lang="ts">
let synchronizationActive = false;
</script>

<script setup lang="ts">
import { ask } from "@tauri-apps/plugin-dialog";
import type { Board } from "@/types/kanban-types";
import { removeMissingLocalCopy, type TrelloMissingItem } from "@/utils/trelloDeletions";
import {
  inspectPendingCreation, legacyTrelloConnection, prepareTrelloBoard, syncTrelloBoard, trelloBackgroundColors,
  type TrelloLink, type SyncConflict,
} from "@/utils/trelloSync";
import {
  createTrelloProject, listTrelloConnections, listTrelloProjects, listTrelloWorkspaces,
  readTrelloProjectLinks, selectedTrelloConnection, withTrelloProjectSetup, writeTrelloProjectLink, type TrelloConnection,
} from "@/utils/trelloProjects";

const props = defineProps<{
  board: Board;
  blocked: boolean;
  commit: (board: Board) => Promise<void>;
}>();
const panel = ref<HTMLDialogElement>();
const store = useTauriStore().store;
const creationKey = () => `trelloPendingBoard:${props.board.id}`;
const link = ref<TrelloLink>();
const busy = ref(false);
const connections = ref<TrelloConnection[]>([]);
const connectionId = ref("");
const connectionName = (id = legacyTrelloConnection) => connections.value.find((connection) => connection.id === id)?.name
  ?? (id === legacyTrelloConnection ? "Existing Trello connection" : "Saved Trello connection");
const newTitle = ref("");
const workspaceId = ref("");
const workspaces = ref<Array<{ id: string; displayName: string }>>([]);
const pendingCreation = ref<{ name: string; workspaceId: string; reference: string; connectionId?: string }>();
const status = ref("");
const syncError = ref(false);
let localSyncTimer: ReturnType<typeof setTimeout> | undefined;
let applyingSync = false;
let localEditsQueued = false;
const conflicts = ref<SyncConflict[]>([]);
const missingItems = ref<TrelloMissingItem[]>([]);
const choices = ref<Record<string, "local" | "remote">>({});
let timer: ReturnType<typeof setInterval> | undefined;
let active = true;
const snapshot = (board: Board): Board => JSON.parse(JSON.stringify(board));
const display = (value: SyncConflict["local"]) => Array.isArray(value) ? value.join(", ") : String(value ?? "None");

async function loadWorkspaces() {
  workspaceId.value = "";
  workspaces.value = [];
  if (!connectionId.value) return;
  workspaces.value = await listTrelloWorkspaces(connectionId.value);
  if (workspaces.value.length === 1) workspaceId.value = workspaces.value[0].id;
  status.value = workspaces.value.length ? "" : "No Trello workspaces are available for this account.";
}

async function changeConnection() {
  busy.value = true;
  try {
    await loadWorkspaces();
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  } finally {
    busy.value = false;
  }
}

async function openPanel() {
  panel.value?.showModal();
  try {
    connections.value = await listTrelloConnections();
    if (link.value || busy.value) return;
    pendingCreation.value = (await store.get<typeof pendingCreation.value>(creationKey())) ?? undefined;
    newTitle.value ||= props.board.title.slice(0, 250);
    connectionId.value = pendingCreation.value
      ? pendingCreation.value.connectionId ?? legacyTrelloConnection
      : await selectedTrelloConnection(connections.value);
    if (!pendingCreation.value) await changeConnection();
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  }
}

const saveLink = writeTrelloProjectLink;

async function createProject() {
  if (busy.value || props.blocked || synchronizationActive) return;
  if (!pendingCreation.value && (!newTitle.value || !workspaces.value.some(({ id }) => id === workspaceId.value))) return;
  busy.value = true;
  synchronizationActive = true;
  const localId = props.board.id;
  const pendingKey = creationKey();
  try {
    const next = await withTrelloProjectSetup(async () => {
      const current = (await readTrelloProjectLinks())[localId];
      if (current) return current;

      let pending = await store.get<NonNullable<typeof pendingCreation.value>>(pendingKey);
      let remote;
      if (pending) {
        const boards = await listTrelloProjects(pending.connectionId ?? legacyTrelloConnection);
        const matches = boards.filter((board) => board.desc === pending!.reference);
        if (matches.length !== 1) {
          throw new Error("Brewlane could not confirm the previous creation. Check Trello for the new board before creating another.");
        }
        remote = matches[0];
      } else {
        pending = {
          name: newTitle.value, workspaceId: workspaceId.value, connectionId: connectionId.value,
          reference: `Created by Kanri · ${crypto.randomUUID()}`,
        };
        await store.set(pendingKey, pending);
        await store.save();
        pendingCreation.value = pending;
        status.value = "Creating a new private Trello board…";
        try {
          remote = await createTrelloProject(pending, connectionId.value);
        } catch (error) {
          if (/^(Trello rejected|Trello could not find|Trello rate limit|Trello returned HTTP 4)/.test(String(error))) {
            await store.delete(pendingKey);
            await store.save();
            pendingCreation.value = undefined;
          }
          throw error;
        }
      }
      if (!remote.id) throw new Error("Trello did not confirm the new board ID.");
      const next: TrelloLink = { boardId: remote.id, connectionId: pending.connectionId ?? legacyTrelloConnection, ids: {}, base: {} };
      await saveLink(localId, next);
      await store.delete(pendingKey);
      await store.save();
      pendingCreation.value = undefined;
      return next;
    });
    if (active) {
      link.value = next;
      status.value = "New Trello board linked.";
    }
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  } finally {
    busy.value = false;
    synchronizationActive = false;
  }
  if (link.value && active) await run();
}

async function run(manual = false, refreshComments = false) {
  if (!active || busy.value || synchronizationActive || !link.value || link.value.pending) return;
  busy.value = true;
  synchronizationActive = true;
  const localId = props.board.id;
  let checkpointed = JSON.parse(JSON.stringify(link.value)) as TrelloLink;
  const before = JSON.stringify(props.board);
  try {
    const next = (await readTrelloProjectLinks())[localId];
    if (!active || !next) return;
    checkpointed = JSON.parse(JSON.stringify(next));
    if (next.pending) {
      link.value = next;
      status.value = "An item creation was interrupted. Review it to resume sync.";
      return;
    }
    const board = snapshot(props.board);
    prepareTrelloBoard(board);
    if (JSON.stringify(board) !== before) {
      if (props.blocked || JSON.stringify(props.board) !== before) {
        localEditsQueued = true;
        status.value = "Finish editing to sync the new items.";
        return;
      }
      applyingSync = true;
      await props.commit(board);
      await nextTick();
      applyingSync = false;
    }
    const prepared = JSON.stringify(props.board);
    status.value = "Syncing…";
    const result = await syncTrelloBoard({
      board, link: next, refreshComments: refreshComments || manual,
      choices: manual ? Object.fromEntries(conflicts.value.flatMap((conflict) =>
        choices.value[conflict.id] ? [[conflict.id, { ...conflict, choice: choices.value[conflict.id] }]] : [])) : {},
      checkpoint: async () => {
        await saveLink(localId, next);
        checkpointed = JSON.parse(JSON.stringify(next));
      },
    });
    if (!active) return;
    conflicts.value = result.conflicts;
    missingItems.value = [
      ...(result.checkedCommentHistory ? [] : missingItems.value.filter((item) => item.kind === "comment")),
      ...result.missing,
    ];
    if (manual) choices.value = {};
    if (props.blocked || JSON.stringify(props.board) !== prepared) {
      link.value = checkpointed;
      localEditsQueued = true;
      status.value = props.blocked ? "Local changes sent. Close the editor to refresh the board."
        : "Brewlane changed during sync. Syncing the latest changes next.";
      return;
    }
    if (JSON.stringify(result.board) !== prepared) {
      applyingSync = true;
      await props.commit(result.board);
      await nextTick();
    }
    await saveLink(localId, next);
    link.value = next;
    syncError.value = result.issues.length > 0;
    const resultMessage = result.conflicts.length ? "Other changes synced. Choose which version to keep for the conflicting cards."
      : `Last synced at ${new Date().toLocaleTimeString()}.`;
    status.value = [resultMessage, ...result.issues.slice(0, 3)].join(" ");
  } catch (error) {
    link.value = checkpointed;
    syncError.value = true;
    status.value = error instanceof Error ? error.message : String(error);
  } finally {
    applyingSync = false;
    busy.value = false;
    synchronizationActive = false;
    if (localEditsQueued && !props.blocked) {
      localEditsQueued = false;
      scheduleLocalSync();
    }
  }
}

async function recover() {
  if (!link.value?.pending || busy.value || synchronizationActive) return;
  busy.value = true;
  synchronizationActive = true;
  try {
    const next: TrelloLink = JSON.parse(JSON.stringify(link.value));
    const pending = next.pending!;
    const matches = await inspectPendingCreation(next);
    if (!active) return;
    if (matches.length > 1) {
      status.value = "Several Trello items match. Archive or rename the duplicates in Trello, then review again.";
      return;
    }
    const name = String(pending.fields.name);
    const prompt = matches.length
      ? `Trello has a matching ${pending.kind} named “${name}”. Link it to the Brewlane item?`
      : `Trello has no matching ${pending.kind} named “${name}”. Retry creation? Check Trello first if the item was renamed or moved.`;
    if (!await ask(prompt, { title: "Resume Trello sync" }) || !active) return;
    if (matches.length) {
      next.ids[pending.localId] = matches[0];
      next.base[pending.localId] = { kind: pending.kind, fields: pending.fields.closed
        ? { ...pending.fields, closed: false } : pending.fields };
    }
    delete next.pending;
    await saveLink(props.board.id, next);
    link.value = next;
    status.value = "Ready to sync.";
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  } finally {
    busy.value = false;
    synchronizationActive = false;
  }
}

async function disconnect() {
  if (busy.value || synchronizationActive) return;
  if (!await ask("Disconnect this Brewlane board from Trello?", { title: "Trello sync" })) return;
  if (!active || busy.value || synchronizationActive) return;
  busy.value = true;
  synchronizationActive = true;
  try {
    await writeTrelloProjectLink(props.board.id, null);
    link.value = undefined;
    if (props.board.trelloMembers?.length) {
      const board = snapshot(props.board);
      delete board.trelloMembers;
      await props.commit(board);
    }
    conflicts.value = [];
    missingItems.value = [];
    choices.value = {};
    status.value = "Disconnected.";
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  } finally {
    busy.value = false;
    synchronizationActive = false;
  }
}

async function confirmLocalRemoval(item: TrelloMissingItem) {
  if (!await ask(`Permanently remove the local copy of this ${item.kind}? This leaves Trello as it is.`, { title: "Remove local copy" })) return;
  if (busy.value || props.blocked || !missingItems.value.some((entry) => entry.id === item.id)) return;
  try {
    const board = snapshot(props.board);
    removeMissingLocalCopy(board, item);
    await props.commit(board);
    missingItems.value = missingItems.value.filter((entry) => entry.id !== item.id);
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  }
}

const backgroundChoice = ref("");
async function changeBackground() {
  if (!link.value || busy.value || props.blocked || !backgroundChoice.value) return;
  try {
    const board = snapshot(props.board);
    board.trelloBackgroundRequest = backgroundChoice.value;
    await props.commit(board);
    scheduleLocalSync();
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  }
}

async function toggleProjectData(event: Event) {
  const control = event.target as HTMLInputElement;
  const enabled = control.checked;
  control.checked = Boolean(link.value?.shareProjectData);
  if (enabled && !await ask("Store this project’s map pins, routes, and Brewlane workflow settings in the linked Trello board description? Anyone with board access can read that data.", { title: "Share Brewlane project data" })) return;
  if (!link.value || busy.value || synchronizationActive) return;
  try {
    const next = (await readTrelloProjectLinks())[props.board.id];
    if (!next) return;
    next.shareProjectData = enabled;
    await saveLink(props.board.id, next);
    link.value = next;
    if (enabled) scheduleLocalSync();
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  }
}

function scheduleLocalSync() {
  clearTimeout(localSyncTimer);
  localSyncTimer = setTimeout(() => {
    if (busy.value || synchronizationActive) {
      localEditsQueued = true;
      return;
    }
    void run();
  }, 1000);
}

watch(() => props.board.lastEdited, () => {
  if (link.value && !applyingSync) scheduleLocalSync();
});
watch(() => props.blocked, (blocked) => {
  if (!blocked && localEditsQueued) {
    localEditsQueued = false;
    scheduleLocalSync();
  }
});

onMounted(async () => {
  try {
    const saved = (await readTrelloProjectLinks())[props.board.id];
    if (!active) return;
    link.value = saved;
    if (link.value?.pending) status.value = "An item creation was interrupted. Review it to resume sync.";
    timer = setInterval(() => void run(), 30_000);
    void run();
  } catch (error) {
    status.value = error instanceof Error ? error.message : String(error);
  }
});

onBeforeUnmount(() => {
  active = false;
  clearInterval(timer);
  clearTimeout(localSyncTimer);
});
</script>

<style scoped>
.trello-panel {
  box-sizing: border-box;
  width: min(28rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 1rem;
  overflow: auto;
  border-radius: 0.75rem;
}

.trello-panel::backdrop {
  background: rgb(0 0 0 / 45%);
}
</style>
