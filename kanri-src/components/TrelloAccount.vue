<template>
  <button type="button" class="bg-elevation-2 bg-elevation-3-hover float-right mr-2 rounded-md px-3 py-2 text-sm"
    aria-haspopup="dialog" @click="open">Trello</button>
  <dialog ref="panel" class="trello-account bg-elevation-1 text-normal text-sm shadow-lg"
    aria-labelledby="trello-account-title" @keydown.stop>
    <div class="flex flex-col gap-3">
      <div class="flex items-center justify-between gap-3">
        <h2 id="trello-account-title" class="text-base font-semibold">Trello projects</h2>
        <button type="button" class="bg-elevation-2 rounded px-2 py-1" @click="panel?.close()">Close</button>
      </div>
      <form v-if="!connected" class="flex flex-col gap-3" @submit.prevent="connect">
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
      </form>
      <form v-else class="flex flex-col gap-3" @submit.prevent="openProject">
        <label>Choose a Trello board
          <select v-model="selected" class="bg-elevation-2 w-full rounded p-2" required>
            <option value="" disabled>{{ projects.length ? "Select a board" : "No open boards loaded" }}</option>
            <option v-for="project in projects" :key="project.id" :value="project.id">
              {{ project.name }}{{ linkedLocalId(project.id) ? " · Linked" : "" }}
            </option>
          </select>
        </label>
        <p>Kanri opens an existing link or creates a new local project for the selected board.</p>
        <div class="flex flex-wrap gap-2">
          <button :disabled="busy || !selected" class="bg-elevation-2 rounded p-2 disabled:opacity-50">
            {{ linkedLocalId(selected) ? "Open linked project" : "Create linked Kanri project" }}
          </button>
          <button type="button" :disabled="busy" class="bg-elevation-2 rounded p-2" @click="refresh">Refresh boards</button>
          <button type="button" :disabled="busy" class="bg-elevation-2 rounded p-2" @click="connected = false">Reconnect account</button>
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
  hasTrelloCredentials, listTrelloProjects, readTrelloProjectLinks,
  withTrelloProjectSetup, writeTrelloProjectLink, type TrelloProject,
} from "@/utils/trelloProjects";
import { syncTrelloBoard, trelloRequest, type TrelloLink, type TrelloRequest } from "@/utils/trelloSync";

const store = useTauriStore().store;
const router = useRouter();
const panel = ref<HTMLDialogElement>();
const connected = ref(false);
const busy = ref(false);
const key = ref("");
const token = ref("");
const selected = ref("");
const status = ref("");
const projects = ref<TrelloProject[]>([]);
const links = ref<Record<string, TrelloLink>>({});
const linkedLocalId = (id: string) => Object.keys(links.value).find((local) => links.value[local].boardId === id);
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

async function refresh() {
  if (busy.value) return;
  busy.value = true;
  status.value = "Loading Trello boards…";
  try {
    [projects.value, links.value] = await Promise.all([listTrelloProjects(), readTrelloProjectLinks()]);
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
    connected.value = await hasTrelloCredentials();
    if (connected.value) await refresh();
  } catch (error) {
    status.value = errorMessage(error);
  }
}

async function connect() {
  if (busy.value) return;
  busy.value = true;
  try {
    status.value = token.value ? "Connecting…" : "Approve Kanri in your browser, then return here.";
    connected.value = token.value
      ? await invoke("trello_credentials", { credentials: { key: key.value, token: token.value }, remove: false })
      : await invoke("trello_browser_connect", { key: key.value });
    key.value = "";
    token.value = "";
  } catch (error) {
    status.value = errorMessage(error);
  } finally {
    busy.value = false;
  }
  if (connected.value) await refresh();
}

const readOnlyTrello: TrelloRequest = (method, endpoint, data) => {
  if (method !== "GET") throw new Error("An existing board can only be read during import.");
  return trelloRequest(method, endpoint, data);
};

async function openProject() {
  const project = projects.value.find((entry) => entry.id === selected.value);
  if (!project || busy.value) return;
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
      const link: TrelloLink = { boardId: project.id, ids: {}, base: {} };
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
