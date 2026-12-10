<template>
  <button type="button" class="kanri-home-action"
    aria-haspopup="dialog" @click="open">Trello projects</button>
  <dialog ref="panel" class="trello-account bg-elevation-1 text-normal text-sm shadow-lg"
    aria-labelledby="trello-account-title" @keydown.stop>
    <div class="flex flex-col gap-3">
      <div class="flex items-center justify-between gap-3">
        <h2 id="trello-account-title" class="text-base font-semibold">Trello projects</h2>
        <button type="button" class="bg-elevation-2 rounded px-2 py-1" @click="panel?.close()">Close</button>
      </div>
      <div v-if="connections.length && !editingConnection" class="flex flex-col gap-2">
        <label>Trello connection
          <select :value="connectionId" :disabled="busy" class="bg-elevation-2 w-full rounded p-2" @change="changeConnection">
            <option v-for="profile in connections" :key="profile.id" :value="profile.id">{{ profile.name }}</option>
          </select>
        </label>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="bg-elevation-2 rounded p-2" :disabled="busy" @click="beginConnection()">Add connection</button>
          <button type="button" class="bg-elevation-2 rounded p-2" :disabled="busy || !connectionId" @click="beginConnection(connectionId)">Reconnect selected account</button>
        </div>
      </div>
      <form v-if="editingConnection" class="flex flex-col gap-3" @submit.prevent="connect">
        <label>Connection name
          <input v-model.trim="connectionName" class="bg-elevation-2 w-full rounded p-2" maxlength="80" placeholder="Uses the Trello account name if blank" />
        </label>
        <label>Trello API key
          <input v-model.trim="key" class="bg-elevation-2 w-full rounded p-2" required autocomplete="off" />
        </label>
        <p>For browser approval, add <code>http://127.0.0.1:8765</code> to Allowed Origins in your Power-Up’s Trello Auth settings.</p>
        <details>
          <summary class="cursor-pointer">Use an existing API token</summary>
          <label>Read/write API token
            <input v-model.trim="token" class="bg-elevation-2 w-full rounded p-2" type="password" autocomplete="off" />
          </label>
        </details>
        <button :disabled="busy" class="bg-elevation-2 rounded p-2 disabled:opacity-50">Connect to Trello</button>
        <button v-if="connections.length" type="button" class="bg-elevation-2 rounded p-2" :disabled="busy" @click="cancelConnection">Cancel</button>
      </form>
      <form v-else-if="connectionId" class="flex flex-col gap-3" @submit.prevent="openProject">
        <label>Choose a Trello board
          <select v-model="selected" class="bg-elevation-2 w-full rounded p-2" required>
            <option value="" disabled>{{ projects.length ? "Select a board" : "No open boards loaded" }}</option>
            <option v-for="project in projects" :key="project.id" :value="project.id">
              {{ project.name }}{{ linkedLocalId(project.id) ? " · Linked" : "" }}
            </option>
          </select>
        </label>
        <p v-if="linkedConnectionName">The existing project syncs through {{ linkedConnectionName }}.</p>
        <p v-else>Brewlane opens an existing link or creates a new local project for the selected board.</p>
        <div class="flex flex-wrap gap-2">
          <button :disabled="busy || !selected" class="bg-elevation-2 rounded p-2 disabled:opacity-50">
            {{ linkedLocalId(selected) ? "Open linked project" : "Create linked Brewlane project" }}
          </button>
          <button type="button" :disabled="busy" class="bg-elevation-2 rounded p-2" @click="refresh">Refresh boards</button>
        </div>
      </form>
      <p v-if="status" role="status" class="break-words">{{ status }}</p>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
import type { Board } from "@/types/kanban-types";
import { generateUniqueID } from "@/utils/idGenerator.js";
import {
  listTrelloConnections, listTrelloProjects, readTrelloProjectLinks,
  selectTrelloConnection, selectedTrelloConnection, type TrelloConnection,
  withTrelloProjectSetup, writeTrelloProjectLink, type TrelloProject,
} from "@/utils/trelloProjects";
import { syncTrelloBoard, legacyTrelloConnection, requestForTrelloConnection, type TrelloLink, type TrelloRequest } from "@/utils/trelloSync";

const store = useTauriStore().store;
const router = useRouter();
const panel = ref<HTMLDialogElement>();
const connections = ref<TrelloConnection[]>([]);
const connectionId = ref("");
const editingConnection = ref(false);
const reconnectId = ref<string>();
const connectionName = ref("");
const busy = ref(false);
const key = ref("");
const token = ref("");
const selected = ref("");
const status = ref("");
const projects = ref<TrelloProject[]>([]);
const links = ref<Record<string, TrelloLink>>({});
const linkedLocalId = (id: string) => Object.keys(links.value).find((local) => links.value[local].boardId === id);
const linkedConnectionName = computed(() => {
  const localId = linkedLocalId(selected.value);
  if (!localId) return undefined;
  const id = links.value[localId].connectionId ?? legacyTrelloConnection;
  return connections.value.find((profile) => profile.id === id)?.name;
});
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

async function refresh() {
  if (busy.value || !connectionId.value) return;
  busy.value = true;
  status.value = "Loading Trello boards…";
  try {
    [projects.value, links.value] = await Promise.all([listTrelloProjects(connectionId.value), readTrelloProjectLinks()]);
    if (!projects.value.some((project) => project.id === selected.value)) selected.value = "";
    status.value = projects.value.length ? "" : "This Trello account has no open boards.";
  } catch (error) {
    status.value = errorMessage(error);
  } finally {
    busy.value = false;
  }
}

async function open() {
  panel.value?.showModal();
  if (busy.value) return;
  try {
    connections.value = await listTrelloConnections();
    connectionId.value = await selectedTrelloConnection(connections.value);
    cancelConnection();
    if (connectionId.value) await refresh();
    else beginConnection();
  } catch (error) {
    status.value = errorMessage(error);
  }
}

function beginConnection(id?: string) {
  reconnectId.value = id;
  connectionName.value = connections.value.find((profile) => profile.id === id)?.name ?? "";
  key.value = "";
  token.value = "";
  status.value = "";
  editingConnection.value = true;
}

function cancelConnection() {
  key.value = "";
  token.value = "";
  editingConnection.value = false;
}

async function changeConnection(event: Event) {
  const id = (event.target as HTMLSelectElement).value;
  if (busy.value || !connections.value.some((profile) => profile.id === id)) return;
  busy.value = true;
  try {
    await selectTrelloConnection(id);
    connectionId.value = id;
    selected.value = "";
    projects.value = [];
  } catch (error) {
    status.value = errorMessage(error);
    return;
  } finally {
    busy.value = false;
  }
  await refresh();
}

async function connect() {
  if (busy.value) return;
  busy.value = true;
  try {
    status.value = token.value ? "Connecting…" : "Approve Brewlane in your browser, then return here.";
    const args = {
      key: key.value,
      name: connectionName.value,
      connectionId: reconnectId.value,
      newConnectionId: reconnectId.value ? undefined : crypto.randomUUID().replaceAll("-", ""),
    };
    const profile = token.value
      ? await invoke<TrelloConnection>("trello_save_connection", { ...args, token: token.value })
      : await invoke<TrelloConnection>("trello_browser_connect", args);
    connections.value = await listTrelloConnections();
    await selectTrelloConnection(profile.id);
    connectionId.value = profile.id;
    selected.value = "";
    projects.value = [];
    cancelConnection();
  } catch (error) {
    status.value = errorMessage(error);
    return;
  } finally {
    busy.value = false;
  }
  await refresh();
}

async function openProject() {
  const project = projects.value.find((entry) => entry.id === selected.value);
  if (!project || busy.value || !connectionId.value) return;
  const profile = connectionId.value;
  const request = requestForTrelloConnection(profile);
  const readOnlyTrello: TrelloRequest = (method, endpoint, data) => {
    if (method !== "GET") throw new Error("An existing board can only be read during import.");
    return request(method, endpoint, data);
  };
  busy.value = true;
  try {
    const id = await withTrelloProjectSetup(async () => {
      links.value = await readTrelloProjectLinks();
      const existing = linkedLocalId(project.id);
      if (existing) {
        const boards = await store.get<Board[]>("boards") ?? [];
        if (boards.some((board) => board.id === existing)) return existing;
        await writeTrelloProjectLink(existing, null);
      }
      status.value = "Reading the selected board…";
      const board: Board = { id: generateUniqueID(), title: project.name, columns: [], lastEdited: new Date().toISOString() };
      const link: TrelloLink = { boardId: project.id, connectionId: profile, ids: {}, base: {} };
      const result = await syncTrelloBoard({
        board, link, choices: {}, request: readOnlyTrello,
        checkpoint: async () => { throw new Error("An existing Trello board cannot be changed during import."); },
      });
      if (!result.board) throw new Error("Trello project could not be imported.");
      const boards = await store.get<Board[]>("boards") ?? [];
      await store.set("boards", [...boards, result.board]);
      try {
        await writeTrelloProjectLink(board.id, link);
      } catch (error) {
        const current = await store.get<Board[]>("boards") ?? [];
        await store.set("boards", current.filter((entry) => entry.id !== board.id));
        await store.save();
        throw error;
      }
      return board.id;
    });
    panel.value?.close();
    await router.push(`/kanban/${id}`);
  } catch (error) {
    status.value = errorMessage(error);
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.trello-account {
  box-sizing: border-box;
  width: min(30rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 1rem;
  overflow: auto;
  border-radius: 0.75rem;
}
.trello-account::backdrop { background: rgb(0 0 0 / 45%); }
</style>
