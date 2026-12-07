import { invoke } from "@tauri-apps/api/core";
import { useTauriStore } from "../stores/tauriStore";
import { trelloRequest, type TrelloLink } from "./trelloSync";

export interface TrelloProject {
  id: string;
  name: string;
  closed?: boolean;
  idOrganization?: string | null;
  desc?: string;
}

type ProjectLinks = Record<string, TrelloLink>;

let editQueue: Promise<void> = Promise.resolve();
let openingProject = false;

export async function listTrelloProjects() {
  const boards = await trelloRequest<TrelloProject[]>("GET", "members/me/boards", {
    filter: "open", fields: "name,closed,idOrganization,desc",
  });
  return boards.filter((board) => !board.closed).sort((a, b) => a.name.localeCompare(b.name));
}

export function createTrelloProject(project: { name: string; workspaceId: string; reference: string }) {
  return trelloRequest<TrelloProject>("POST", "boards", {
    name: project.name, desc: project.reference, idOrganization: project.workspaceId, prefs_permissionLevel: "private",
    defaultLists: false, defaultLabels: false,
  });
}

export function listTrelloWorkspaces() {
  return trelloRequest<Array<{ id: string; displayName: string }>>("GET", "members/me/organizations", {
    fields: "displayName",
  });
}

export const hasTrelloCredentials = () => invoke<boolean>("trello_credentials", { remove: false });

async function readLinks(): Promise<ProjectLinks> {
  const store = useTauriStore().store;
  const links = await store.get<ProjectLinks>("trelloSyncProjectLinks");
  if (links) return links;
  const previous = await store.get<{ localId: string; value: TrelloLink }>("trelloSyncLink");
  return previous ? { [previous.localId]: previous.value } : {};
}

export const readTrelloProjectLinks = () => readLinks();

export function writeTrelloProjectLink(localId: string, value: TrelloLink | null) {
  const update = editQueue.then(async () => {
    const store = useTauriStore().store;
    const links = await readLinks();
    if (value) {
      if (Object.entries(links).some(([id, link]) => id !== localId && link.boardId === value.boardId)) {
        throw new Error("That Trello board already has a linked Kanri project.");
      }
      if (links[localId] && links[localId].boardId !== value.boardId) {
        throw new Error("This Kanri project already has a Trello board.");
      }
      links[localId] = value;
    } else {
      delete links[localId];
    }
    await store.set("trelloSyncProjectLinks", links);
    await store.save();
  });
  editQueue = update.catch(() => {});
  return update;
}

export async function withTrelloProjectSetup<T>(operation: () => Promise<T>) {
  if (openingProject) throw new Error("A Trello project is already being set up.");
  openingProject = true;
  try {
    return await operation();
  } finally {
    openingProject = false;
  }
}
