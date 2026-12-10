import { z } from "zod";
import type { Board } from "../types/kanban-types";
import type { SyncConflict, TrelloLink, TrelloRequest } from "./trelloSync";

const id = z.string().min(1).max(120);
const point = { lat: z.number().min(-85).max(85), lng: z.number().min(-180).max(180) };
const name = z.string().min(1).max(200);
const schema = z.object({
  mapEnabled: z.boolean(),
  places: z.array(z.object({ id, name, ...point, cardId: id.optional(), group: z.string().trim().min(1).max(60).optional() })).max(150),
  routes: z.array(z.object({
    id, name, mode: z.enum(["driving", "walking"]),
    startsAt: z.string().datetime().optional(), finishBy: z.string().datetime().optional(),
    stops: z.array(z.object({ id, name, ...point, placeId: id.optional(), cardId: id.optional(), visitDate: z.string().date().optional(), stayMinutes: z.number().int().min(0).max(1440).optional() })).max(50),
  })).max(30),
  workflow: z.object({ completeChecklist: z.boolean().optional(), checklistDestination: id.optional(),
    completionDestination: id.optional() }).nullable(),
});

const marker = /(?:^|\n)<!-- kanri-sync:v1\n([a-zA-Z0-9+/=]+)\n-->(?=\n|$)/;
type ProjectData = z.infer<typeof schema>;

function encoded(value: ProjectData) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))));
}

function decode(content: string): ProjectData | undefined {
  if (content.length > 14_000) return;
  try {
    return schema.parse(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content), (character) => character.charCodeAt(0)))));
  } catch {
    return;
  }
}

export async function syncKanriProjectData(options: {
  board: Board;
  link: TrelloLink;
  description: string;
  request: TrelloRequest;
  choices: Record<string, SyncConflict & { choice: "local" | "remote" }>;
  conflicts: SyncConflict[];
  issues: string[];
}) {
  const { board, link, description, request, choices, conflicts, issues } = options;
  if (!link.shareProjectData) return;
  const remoteMatch = marker.exec(description);
  const remote = remoteMatch?.[1];
  if (remote && !decode(remote)) {
    issues.push("The existing Kanri project data on Trello could not be read.");
    return;
  }
  const boardCardIds = new Set(board.columns.flatMap((column) => column.cards.flatMap((card) => card.id ?? [])));
  const boardListIds = new Set(board.columns.map((list) => list.id));
  const remoteCard = (cardId?: string) => cardId && boardCardIds.has(cardId) ? link.ids[cardId] : undefined;
  const remoteList = (listId?: string) => listId && boardListIds.has(listId) ? link.ids[listId] : undefined;
  const workflow = board.workflow;
  const parsed = schema.safeParse({
    mapEnabled: Boolean(board.mapEnabled),
    places: (board.mapPlaces ?? []).map((place) => ({ ...place, cardId: remoteCard(place.cardId) })),
    routes: (board.mapRoutes ?? []).map((route) => ({
      ...route, stops: route.stops.map((stop) => ({ ...stop, cardId: remoteCard(stop.cardId) })),
    })),
    workflow: workflow ? { ...workflow, checklistDestination: remoteList(workflow.checklistDestination),
      completionDestination: remoteList(workflow.completionDestination) } : null,
  });
  if (!parsed.success) {
    issues.push("The Kanri map or workflow data is too large or contains an unsupported value.");
    return;
  }
  const text = JSON.stringify(parsed.data);
  if (new TextEncoder().encode(text).length > 10_000) {
    issues.push("Kanri map and workflow data exceed the Trello description size available for sync.");
    return;
  }
  const local = encoded(parsed.data);
  if (local === remote) {
    link.projectDataBase = local;
    return;
  }
  const id = `project-data:${board.id}`;
  const choice = choices[id];
  const choiceMatches = choice?.local === local && choice.remote === (remote ?? null);
  const empty = !parsed.data.mapEnabled && !parsed.data.places.length && !parsed.data.routes.length && !parsed.data.workflow;
  const pull = Boolean(remote && (choiceMatches && choice.choice === "remote" ||
    local === link.projectDataBase || (!link.projectDataBase && empty)));
  const push = choiceMatches && choice.choice === "local" || remote === link.projectDataBase;
  if (pull && remote) {
    const incoming = decode(remote)!;
    const cards = new Map([...boardCardIds].map((id) => [link.ids[id], id]));
    const lists = new Map([...boardListIds].map((id) => [link.ids[id], id]));
    board.mapEnabled = incoming.mapEnabled;
    board.mapPlaces = incoming.places.map((place) => ({ ...place, cardId: place.cardId ? cards.get(place.cardId) : undefined }));
    const previousRoutes = new Map((board.mapRoutes ?? []).map((route) => [route.id, route]));
    board.mapRoutes = incoming.routes.map((route) => {
      const known = previousRoutes.get(route.id);
      const sameStops = known?.stops.length === route.stops.length && route.stops.every((stop, index) => {
        const previous = known.stops[index];
        return previous.id === stop.id && previous.lat === stop.lat && previous.lng === stop.lng;
      });
      return {
        ...route,
        estimate: sameStops && known.mode === route.mode ? known.estimate : undefined,
        importedPath: sameStops ? known.importedPath : undefined,
        stops: route.stops.map((stop) => ({ ...stop, cardId: stop.cardId ? cards.get(stop.cardId) : undefined })),
      };
    });
    board.workflow = incoming.workflow ? {
      ...incoming.workflow,
      checklistDestination: incoming.workflow.checklistDestination ? lists.get(incoming.workflow.checklistDestination) : undefined,
      completionDestination: incoming.workflow.completionDestination ? lists.get(incoming.workflow.completionDestination) : undefined,
    } : undefined;
    link.projectDataBase = remote;
    return;
  }
  if (push) {
    if (!remote && empty) return;
    const block = `<!-- kanri-sync:v1\n${local}\n-->`;
    const next = remoteMatch ? description.replace(marker, (match) => match.startsWith("\n") ? "\n" + block : block)
      : [description, block].filter(Boolean).join("\n\n");
    if (next.length > 16_000) {
      issues.push("There is not enough space in the Trello board description for Kanri project data.");
      return;
    }
    try {
      await request("PUT", `boards/${link.boardId}`, { desc: next });
      link.projectDataBase = local;
    } catch {
      issues.push("Could not save Kanri map and workflow data to Trello.");
    }
    return;
  }
  conflicts.push({ id, label: "Kanri map and workflow settings", local, remote: remote ?? null,
    display: { local: "This Brewlane project’s map and workflow", remote: remote ? "Data stored on Trello" : "No data stored on Trello" } });
}
