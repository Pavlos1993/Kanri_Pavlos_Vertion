import { invoke } from "@tauri-apps/api/core";
import type { Board, Card, CardAttachment, CardComment, CardPriority, Column, Tag, Task, TrelloMember } from "../types/kanban-types";
import { tagColor, tagStyle } from "./tagColors";
import { descriptionToMarkdown, plainDescription, renderTrelloDescription } from "./trelloDescriptions";
import { syncKanriProjectData } from "./trelloProjectData";
import { applyConfirmedTrelloDeletions, type TrelloMissingItem } from "./trelloDeletions";
import { syncTrelloCustomFields, type TrelloField, type TrelloFieldItem } from "./trelloCustomFields";

type Kind = "list" | "label" | "card" | "checklist" | "item" | "attachment" | "comment";
type Field = string | number | boolean | string[] | null;
type Fields = Record<string, Field>;
type Entity = { kind: Kind; fields: Fields };
type Snapshot = Record<string, Entity>;
type RemoteEntity = Entity & { pos?: number };

export interface TrelloLink {
  connectionId?: string;
  boardId: string;
  ids: Record<string, string>;
  base: Snapshot;
  pending?: { localId: string; kind: Kind; fields: Fields };
  starterLists?: string[];
  commentCursor?: string;
  boardTitle?: string;
  shareProjectData?: boolean;
  projectDataBase?: string;
  commentRefreshAt?: number;
  customFieldIds?: Record<string, string>;
  customFieldValues?: Record<string, string | number | boolean | null>;
}

type ConflictChoices = Record<string, SyncConflict & { choice: "local" | "remote" }>;

export interface SyncConflict {
  id: string;
  display?: { local: string; remote: string };
  label: string;
  local: Field;
  remote: Field;
}

interface TrelloList { id: string; name: string; closed: boolean; pos: number }
interface TrelloLabel { id: string; name: string; color: string | null }
interface TrelloCard {
  id: string; name: string; idList: string; desc: string; closed: boolean;
  due: string | null; start?: string | null; dueComplete: boolean; idLabels: string[]; idMembers?: string[]; pos: number;
  customFieldItems?: TrelloFieldItem[];
  idAttachmentCover?: string | null;
  cover?: { idAttachment?: string | null };
  attachments?: {
    id: string; name: string; url: string; isUpload: boolean;
    previews?: { id: string; url: string; width: number; height: number }[];
  }[];
}
interface TrelloChecklist {
  id: string; idCard: string; name: string; pos: number;
  checkItems: { id: string; name: string; state: string; pos: number; due?: string | null; idMember?: string | null }[];
}

interface TrelloComment {
  id: string;
  date: string;
  data: { text?: string; card?: { id: string } };
  memberCreator?: { id?: string; fullName?: string; username?: string };
}

export const trelloBackgroundColors = ["blue", "orange", "green", "red", "purple", "pink", "lime", "sky", "grey"];

const priorityColors: Record<CardPriority, string> = { low: "blue", normal: "green", high: "orange", urgent: "red" };
const priorityName = (priority: CardPriority) => `Kanri priority: ${priority}`;
const priorityLevels: CardPriority[] = ["urgent", "high", "normal", "low"];
const priorityForLabel = (label: TrelloLabel) => priorityLevels.find((priority) => priorityName(priority) === label.name);
const attachmentKey = (cardId: string, id: string) => `${cardId}:attachment:${id}`;
const commentKey = (cardId: string, id: string) => `${cardId}:comment:${id}`;

export type TrelloRequest = <T>(method: "GET" | "POST" | "PUT" | "DELETE", endpoint: string, data?: Record<string, unknown>) => Promise<T>;

export const legacyTrelloConnection = "legacy";
export const requestForTrelloConnection = (connectionId = legacyTrelloConnection): TrelloRequest =>
  (method, endpoint, data) => invoke("trello_request", { method, endpoint, data, connectionId });
export const trelloRequest = requestForTrelloConnection();

const palette: Record<string, string> = {
  green: "#4bce97", yellow: "#f5cd47", orange: "#fea362", red: "#f87168",
  purple: "#9f8fef", blue: "#579dff", sky: "#6cc3e0", lime: "#94c748",
  pink: "#e774bb", black: "#8590a2", green_dark: "#216e4e",
  yellow_dark: "#7f5f01", orange_dark: "#a54800", red_dark: "#ae2e24",
  purple_dark: "#5e4db2", blue_dark: "#0055cc", sky_dark: "#206a83",
  lime_dark: "#4c6b1f", pink_dark: "#943d73", black_dark: "#44546f",
  green_light: "#baf3db", yellow_light: "#f8e6a0", orange_light: "#ffe2bd",
  red_light: "#ffd5d2", purple_light: "#dfd8fd", blue_light: "#cce0ff",
  sky_light: "#c6edfb", lime_light: "#d3f1a7", pink_light: "#fdd0ec", black_light: "#dcdfe4",
};

function colorName(color?: string | null) {
  if (!color || !/^#[a-f\d]{6}$/i.test(color)) return null;
  const distance = (candidate: string) => [1, 3, 5].reduce((sum, offset) =>
    sum + (parseInt(color.slice(offset, offset + 2), 16) - parseInt(candidate.slice(offset, offset + 2), 16)) ** 2, 0);
  return Object.keys(palette).reduce((best, name) =>
    distance(palette[name]) < distance(palette[best]) ? name : best);
}

function cardMarkdown(card: Card, baseline?: Field) {
  const html = card.description ?? "";
  if (card.trelloDescription?.html === html) return card.trelloDescription.markdown;
  // Older linked cards were saved as plain text; keep the exact last-synced Markdown on migration.
  if (!card.trelloDescription && typeof baseline === "string" && plainDescription(html) === baseline) return baseline;
  return descriptionToMarkdown(html);
}

const date = (value: Card["dueDate"]) =>
  value && Number.isFinite(new Date(value).valueOf()) ? new Date(value).toISOString() : null;

const defaultChecklist = (cardId: string) => `default:${cardId}`;
const ordered = <T extends { pos: number }>(items: T[]) => [...items].sort((a, b) => a.pos - b.pos);
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

export function prepareTrelloBoard(board: Board) {
  for (const tag of board.globalTags ?? []) tag.id ||= crypto.randomUUID();
  for (const column of board.columns) {
    for (const card of column.cards) {
      card.id ||= crypto.randomUUID();
      for (const task of card.tasks ?? []) task.id ||= crypto.randomUUID();
    }
  }
}

function localSnapshot(board: Board, baseline: Snapshot): Snapshot {
  const snapshot: Snapshot = {};
  const add = (id: string, kind: Kind, fields: Fields) => { snapshot[id] = { kind, fields }; };
  const labels = board.globalTags ?? [];
  for (const tag of labels) {
    if (!priorityLevels.some((priority) => priorityName(priority) === tag.text)) {
      add(tag.id!, "label", { name: tag.text, color: colorName(tagColor(tag)) });
    }
  }
  board.columns.forEach((column, order) => {
    add(column.id, "list", { name: column.title, closed: Boolean(column.archivedAt), order });
    column.cards.filter((card) => card.name !== "---").forEach((card, order) => {
      const id = card.id!;
      const labelIds = (card.tags ?? []).flatMap((tag) => {
        const match = labels.find((label) => label.id === tag.id || label.text === tag.text);
        return match?.id && snapshot[match.id]?.kind === "label" ? [match.id] : [];
      });
      add(id, "card", { name: card.name, parent: column.id, closed: Boolean(card.archivedAt), order,
        desc: cardMarkdown(card, baseline[id]?.fields.desc), due: date(card.dueDate), start: date(card.startDate), priority: card.priority ?? null,
        dueComplete: Boolean(card.isDueDateCompleted), labels: [...new Set(labelIds)].sort(),
        ...(card.trelloMemberIds && { members: [...new Set(card.trelloMemberIds)].sort() }) });
      for (const attachment of card.attachments ?? []) {
        add(attachmentKey(id, attachment.id), "attachment", {
          parent: id, name: attachment.name, url: attachment.kind === "link" ? attachment.url ?? null : null,
          download: attachment.trelloFile?.downloadUrl ?? null,
          file: attachment.kind === "file",
        });
      }
      for (const comment of card.comments ?? []) {
        if (comment.author !== "me" || comment.request || comment.inReplyTo || comment.failed || !comment.id || !comment.text.trim()) continue;
        add(commentKey(id, comment.id), "comment", {
          parent: id, name: comment.text, at: comment.at, author: comment.trelloAuthor ?? null, authorId: comment.trelloAuthorId ?? null,
        });
      }
      const tasks = card.tasks ?? [];
      const checklists = [...(card.checklists ?? [])];
      if (tasks.some((task) => !task.checklistId || !checklists.some((list) => list.id === task.checklistId))) {
        checklists.unshift({ id: defaultChecklist(id), name: "Checklist" });
      }
      checklists.forEach((checklist, order) => {
        add(checklist.id, "checklist", { name: checklist.name, parent: id, order });
        const items = checklist.id === defaultChecklist(id)
          ? tasks.filter((task) => !card.checklists?.some((list) => list.id === task.checklistId))
          : tasks.filter((task) => task.checklistId === checklist.id);
        items.forEach((item, order) => add(item.id!, "item", {
          name: item.name, parent: checklist.id, checked: item.finished, order,
          ...(Object.hasOwn(item, "dueDate") && { due: item.dueDate?.slice(0, 10) || null }),
          ...(Object.hasOwn(item, "trelloMemberId") && { member: item.trelloMemberId || null }),
        }));
      });
    });
  });
  return snapshot;
}

export async function readTrelloBoard(boardId: string, request: TrelloRequest = trelloRequest) {
  const board = await request<{ id: string; name: string; closed: boolean; desc?: string; customFields?: TrelloField[];
    prefs?: { background?: string; backgroundColor?: string | null; backgroundImage?: string | null } }>("GET", `boards/${boardId}`, {
    fields: "name,closed,prefs,desc", customFields: "true",
  });
  if (board.closed) throw new Error("The Trello board is archived.");
  const root = `boards/${board.id}`;
  const [lists, cards, labels, checklists, members] = await Promise.all([
    request<TrelloList[]>("GET", `${root}/lists/all`, { fields: "name,closed,pos" }),
    request<TrelloCard[]>("GET", `${root}/cards/all`, { fields: "name,idList,desc,closed,due,start,dueComplete,idLabels,idMembers,pos,idAttachmentCover,cover", attachments: "true", attachment_fields: "name,url,isUpload,previews", customFieldItems: "true" }),
    request<TrelloLabel[]>("GET", `${root}/labels`, { fields: "name,color", limit: "1000" }),
    request<TrelloChecklist[]>("GET", `${root}/checklists`, { checkItems: "all", fields: "name,idCard,pos", checkItem_fields: "name,state,pos,due,idMember" }),
    request<TrelloMember[]>("GET", `${root}/members`, { fields: "fullName,username,avatarUrl" }),
  ]);
  return { board, lists, cards, labels, checklists, members };
}

type RemoteBoard = Awaited<ReturnType<typeof readTrelloBoard>>;

async function readTrelloComments(boardId: string, cursor: string | undefined, request: TrelloRequest) {
  const comments: TrelloComment[] = [];
  let before: string | undefined;
  let latest: string | undefined;
  // Fetch recent actions in Trello’s documented ID order and retain a cursor across runs.
  for (let page = 0; page < 10; page++) {
    const batch = await request<TrelloComment[]>("GET", `boards/${boardId}/actions`, {
      filter: "commentCard", limit: "1000", ...(before && { before }),
    });
    if (!Array.isArray(batch) || !batch.length) break;
    latest ??= batch[0].id;
    const cursorIndex = cursor ? batch.findIndex((entry) => entry.id === cursor) : -1;
    // Include the cursor record so its metadata can reconcile an interrupted local save.
    comments.push(...(cursorIndex < 0 ? batch : batch.slice(0, cursorIndex + 1)));
    if (cursorIndex >= 0 || batch.length < 1000) break;
    const next = batch.at(-1)?.id;
    if (!next || next === before) break;
    before = next;
    if (page === 9) throw new Error("Trello comment history exceeds the supported 10,000-action scan.");
  }
  return { comments, latest };
}

function remoteSnapshot(data: RemoteBoard, link: TrelloLink, comments: TrelloComment[] = []): Record<string, RemoteEntity> {
  const reverse = new Map(Object.entries(link.ids).map(([local, remote]) => [remote, local]));
  const localId = (id: string, fallback = `trello:${id}`) => {
    const local = reverse.get(id) ?? fallback;
    link.ids[local] = id;
    return local;
  };
  const snapshot: Record<string, RemoteEntity> = {};
  const add = (id: string, kind: Kind, fields: Fields, pos?: number, fallback?: string) => {
    snapshot[localId(id, fallback)] = { kind, fields, pos };
  };
  const priorities = new Map<string, CardPriority>();
  for (const label of data.labels) {
    const priority = priorityForLabel(label);
    if (priority) priorities.set(label.id, priority);
    else add(label.id, "label", { name: label.name, color: label.color });
  }
  ordered(data.lists).forEach((list, order) => {
    add(list.id, "list", { name: list.name, closed: list.closed, order }, list.pos);
    ordered(data.cards.filter((card) => card.idList === list.id)).forEach((card, order) => {
      const cardId = localId(card.id);
      const priority = priorityLevels.find((level) => card.idLabels.some((label) => priorities.get(label) === level));
      add(card.id, "card", { name: card.name, parent: localId(list.id), closed: card.closed, order,
        desc: card.desc ?? "", due: date(card.due), start: date(card.start), priority: priority ?? null, dueComplete: card.dueComplete,
        labels: card.idLabels.filter((id) => !priorities.has(id)).map((id) => localId(id)).sort(),
        members: [...(card.idMembers ?? [])].sort() }, card.pos);
      for (const attachment of card.attachments ?? []) {
        if (!attachment.id || !attachment.url || !/^https?:\/\//i.test(attachment.url)) continue;
        add(attachment.id, "attachment", { parent: cardId, name: attachment.name,
          url: attachment.isUpload ? null : attachment.url, download: attachment.isUpload ? attachment.url : null,
          file: attachment.isUpload }, undefined, attachmentKey(cardId, `trello:${attachment.id}`));
      }
      ordered(data.checklists.filter((checklist) => checklist.idCard === card.id)).forEach((checklist, order) => {
        add(checklist.id, "checklist", { name: checklist.name, parent: localId(card.id), order }, checklist.pos);
        ordered(checklist.checkItems).forEach((item, order) => {
          add(item.id, "item", { name: item.name, parent: localId(checklist.id),
            checked: item.state === "complete", order, due: item.due?.slice(0, 10) ?? null, member: item.idMember || null }, item.pos);
        });
      });
    });
  });
  for (const comment of comments) {
    const card = comment.data?.card?.id;
    if (!card || !comment.id || typeof comment.data.text !== "string") continue;
    const cardId = reverse.get(card) ?? `trello:${card}`;
    if (snapshot[cardId]?.kind !== "card") continue;
    add(comment.id, "comment", { parent: cardId, name: comment.data.text, at: comment.date,
      author: comment.memberCreator?.fullName ?? comment.memberCreator?.username ?? "Trello member", authorId: comment.memberCreator?.id ?? null },
      undefined, commentKey(cardId, `trello:${comment.id}`));
  }
  return snapshot;
}

export function linkTrelloBoard(board: Board, remote: RemoteBoard): TrelloLink {
  if (remote.lists.length && board.columns.some((column) =>
    column.cards.some((card) => card.name !== "---"))) {
    throw new Error("Both boards contain work. Use a new empty Kanri board to link this Trello board.");
  }
  const link: TrelloLink = { boardId: remote.board.id, ids: {}, base: {} };
  if (remote.lists.length) link.starterLists = board.columns.map((list) => list.id);

  return link;
}

const endpoints: Record<Kind, string> = {
  list: "lists", label: "labels", card: "cards", checklist: "checklists", item: "checkItems", attachment: "attachments", comment: "comments",
};
const kinds: Kind[] = ["list", "label", "card", "checklist", "item", "attachment", "comment"];

async function writeEntity(
  request: TrelloRequest, link: TrelloLink, id: string, kind: Kind, fields: Fields,
  parent: Field, position: Field | undefined, previousParent?: Field, priorityLabel?: string,
) {
  const remoteId = link.ids[id];
  const parentId = typeof parent === "string" ? link.ids[parent] : undefined;
  if (kind === "attachment") {
    const payload: Fields = { name: fields.name };
    if (fields.file) payload.localFileId = id.slice(id.indexOf(":attachment:") + ":attachment:".length);
    else payload.url = fields.url;
    return request<{ id: string }>("POST", `cards/${parentId}/attachments`, payload);
  }
  if (kind === "comment") {
    return remoteId
      ? request<{ id: string }>("PUT", `cards/${parentId}/actions/${remoteId}/comments`, { text: fields.name })
      : request<{ id: string }>("POST", `cards/${parentId}/actions/comments`, { text: fields.name });
  }
  const data = { ...fields };
  delete data.order;
  delete data.parent;
  if (position !== undefined) data.pos = position;
  if (Array.isArray(data.labels)) {
    const ids = data.labels.map((label) => link.ids[label]).filter(Boolean);
    if (priorityLabel) ids.push(priorityLabel);
    data.idLabels = ids.join(",");
  }
  delete data.labels;
  delete data.priority;
  delete data.members;
  if (typeof data.checked === "boolean") {
    if (remoteId) data.state = data.checked ? "complete" : "incomplete";
    if (remoteId) delete data.checked;
  }
  let endpoint = endpoints[kind];
  if (!remoteId && (kind === "list" || kind === "label")) data.idBoard = link.boardId;
  if (!remoteId) delete data.closed;
  if (kind === "card" && (!remoteId || "parent" in fields)) data.idList = parentId!;
  if (kind === "checklist" && !remoteId) data.idCard = parentId!;
  if (kind === "item") {
    if ("member" in data) data.idMember = data.member;
    delete data.member;
    if (typeof data.due === "string") data.due = `${data.due}T23:59:00.000Z`;
    const oldParent = typeof previousParent === "string" ? link.ids[previousParent] : parentId;
    if (remoteId) {
      const cardId = link.ids[String(link.base[String(previousParent ?? parent)]?.fields.parent)];
      endpoint = `cards/${cardId}/checklist/${oldParent}/checkItem`;
      if ("parent" in fields) data.idChecklist = parentId!;
    } else {
      endpoint = `checklists/${parentId}/checkItems`;
    }
  }
  if (!Object.keys(data).length && remoteId) return { id: remoteId };
  return request<{ id: string }>(remoteId ? "PUT" : "POST", remoteId ? `${endpoint}/${remoteId}` : endpoint, data);
}

function siblingOrderChanged(id: string, snapshot: Snapshot, baseline: Snapshot) {
  const subject = snapshot[id];
  const before = baseline[id];
  if (!subject || !before || subject.fields.parent !== before.fields.parent ||
      typeof subject.fields.order !== "number" || typeof before.fields.order !== "number") return false;
  return Object.entries(baseline).some(([peerId, previous]) => {
    const now = snapshot[peerId];
    return peerId !== id && previous.kind === subject.kind && previous.fields.parent === before.fields.parent &&
      now?.fields.parent === subject.fields.parent && typeof previous.fields.order === "number" &&
      typeof now?.fields.order === "number" &&
      (Number(previous.fields.order) < Number(before.fields.order)) !== (Number(now.fields.order) < Number(subject.fields.order));
  });
}

function mergedFields(id: string, local: Entity, remote: Entity, baseline: Entity | undefined,
  choices: ConflictChoices, conflicts: SyncConflict[], order: { localChanged: boolean; remoteChanged: boolean }) {
  const fields: Fields = { ...remote.fields };
  for (const [field, localValue] of Object.entries(local.fields)) {
    const remoteValue = remote.fields[field];
    const baseValue = baseline && field in baseline.fields ? baseline.fields[field]
      : field === "priority" || field === "start" ? null : undefined;
    if (field === "members" && Array.isArray(localValue) && Array.isArray(remoteValue)) {
      const localMembers = new Set(localValue);
      const remoteMembers = new Set(remoteValue);
      const baselineMembers = new Set(Array.isArray(baseValue) ? baseValue : []);
      fields.members = [...new Set([...localMembers, ...remoteMembers, ...baselineMembers])].filter((member) => {
        const locallyAssigned = localMembers.has(member);
        return locallyAssigned !== baselineMembers.has(member) ? locallyAssigned : remoteMembers.has(member);
      }).sort();
      continue;
    }
    if (field === "order") {
      if (local.fields.parent !== remote.fields.parent) {
        if (fields.parent === local.fields.parent) fields.order = localValue;
        continue;
      }
      if (!order.localChanged || same(localValue, remoteValue)) continue;
      if (!order.remoteChanged) {
        fields.order = localValue;
        continue;
      }
    } else if (same(localValue, remoteValue) || same(localValue, baseValue)) continue;
    if (field !== "order" && same(remoteValue, baseValue)) {
      fields[field] = localValue;
      continue;
    }
    const key = `${id}:${field}`;
    const choice = choices[key];
    if (choice && same(choice.local, localValue) && same(choice.remote, remoteValue)) {
      if (choice.choice === "local") fields[field] = localValue;
    } else {
      conflicts.push({ id: key, label: `${local.fields.name} · ${field}`, local: localValue, remote: remoteValue });
    }
  }
  return fields;
}

async function updateCardMembers(request: TrelloRequest, cardId: string, previous: Field | undefined, target: string[]) {
  const before = new Set(Array.isArray(previous) ? previous : []);
  const after = new Set(target);
  const added = target.filter((member) => !before.has(member));
  const removed = [...before].filter((member) => !after.has(member));
  for (const member of added) await request("POST", `cards/${cardId}/idMembers`, { value: member });
  for (const member of removed) await request("DELETE", `cards/${cardId}/idMembers/${member}`);
  const result = await request<{ idMembers: string[] }>("GET", `cards/${cardId}`, { fields: "idMembers" });
  if (!Array.isArray(result.idMembers)) throw new Error("Trello did not confirm the card’s members.");
  const verified = [...new Set(result.idMembers)].sort();
  if (added.some((id) => !verified.includes(id)) || removed.some((id) => verified.includes(id))) {
    throw new Error("Trello did not confirm one or more assignment changes.");
  }
  return verified;
}

function applyTrelloPreviews(board: Board, data: RemoteBoard, link: TrelloLink) {
  const trelloCards = new Map(data.cards.map((card) => [card.id, card]));
  for (const column of board.columns) {
    for (const card of column.cards) {
      if (!card.id) continue;
      const trelloCard = trelloCards.get(link.ids[card.id]);
      if (!trelloCard) continue;
      card.trelloCoverAttachmentId = trelloCard.idAttachmentCover ?? trelloCard.cover?.idAttachment ?? undefined;
      const remoteFiles = new Map(trelloCard.attachments?.map((attachment) => [attachment.id, attachment]));
      for (const attachment of card.attachments ?? []) {
        const remote = remoteFiles.get(link.ids[attachmentKey(card.id, attachment.id)]);
        if (!remote) continue;
        const variants = (remote.previews ?? [])
          .filter((preview) => typeof preview.url === "string" && typeof preview.id === "string" && preview.width > 0)
          .sort((a, b) => a.width - b.width);
        const preview = variants.find((variant) => variant.width >= 300) ?? variants.at(-1);
        attachment.trelloPreview = preview && remote.isUpload
          ? { cardId: trelloCard.id, attachmentId: remote.id, id: preview.id, url: preview.url, connectionId: link.connectionId } : undefined;
      }
    }
  }
}

function applySnapshot(board: Board, desired: Snapshot, link: TrelloLink) {
  const columns = new Map(board.columns.map((list) => [list.id, list]));
  const cards = new Map(board.columns.flatMap((list) => list.cards.map((card) => [card.id!, card] as const)));
  const items = new Map([...cards.values()].flatMap((card) => (card.tasks ?? []).map((item) => [item.id!, item] as const)));
  const labels = new Map((board.globalTags ?? []).map((label) => [label.id!, label]));
  const byKind = (kind: Kind, parent?: string) => Object.entries(desired)
    .filter(([, entity]) => entity.kind === kind && (parent === undefined || entity.fields.parent === parent))
    .sort(([, a], [, b]) => Number(a.fields.order ?? 0) - Number(b.fields.order ?? 0));
  const archive = (value: Field, previous?: string) => value ? previous ?? new Date().toISOString() : undefined;
  for (const [id, { fields }] of byKind("label")) {
    const prior = labels.get(id);
    const previousColor = prior ? tagColor(prior) : undefined;
    const color = colorName(previousColor) === fields.color ? previousColor : palette[String(fields.color)];
    const tag: Tag = { ...prior, id, text: String(fields.name), color };
    tag.style = tagStyle(tag);
    labels.set(id, tag);
  }
  board.globalTags = [...labels.values()];
  board.columns = byKind("list").map(([id, { fields }]) => {
    const prior = columns.get(id);
    const column: Column = { ...prior, id, title: String(fields.name), archivedAt: archive(fields.closed, prior?.archivedAt), cards: [] };
    column.cards = byKind("card", id).map(([cardId, { fields }]) => {
      const prior = cards.get(cardId);
      const desc = String(fields.desc);
      const description = prior && cardMarkdown(prior, link.base[cardId]?.fields.desc) === desc &&
        (prior.trelloDescription || descriptionToMarkdown(prior.description ?? "") === desc) && prior.description
        ? prior.description : renderTrelloDescription(desc);
      const card: Card = { ...prior, id: cardId, name: String(fields.name),
        archivedAt: archive(fields.closed, prior?.archivedAt), dueDate: fields.due as string | null,
        startDate: typeof fields.start === "string" ? fields.start : undefined,
        priority: typeof fields.priority === "string" ? fields.priority as CardPriority : undefined,
        isDueDateCompleted: Boolean(fields.dueComplete), description,
        trelloDescription: { markdown: desc, html: description },
        tags: (fields.labels as string[]).flatMap((id) => labels.get(id) ?? []), checklists: [], tasks: [],
        trelloMemberIds: fields.members as string[] ?? prior?.trelloMemberIds };
      for (const [checklistId, { fields }] of byKind("checklist", cardId)) {
        const defaultId = checklistId === defaultChecklist(cardId) && fields.name === "Checklist";
        if (!defaultId) card.checklists!.push({ id: checklistId, name: String(fields.name) });
        for (const [itemId, { fields }] of byKind("item", checklistId)) {
          const task: Task = { ...items.get(itemId), id: itemId, name: String(fields.name),
            finished: Boolean(fields.checked), checklistId: defaultId ? undefined : checklistId,
            dueDate: typeof fields.due === "string" ? fields.due : "",
            trelloMemberId: typeof fields.member === "string" ? fields.member : "" };
          card.tasks!.push(task);
        }
      }
      const files = new Map((prior?.attachments ?? []).map((attachment) => [attachment.id, attachment]));
      for (const [key, { fields }] of byKind("attachment", cardId)) {
        const id = key.slice(key.indexOf(":attachment:") + ":attachment:".length);
        const existing = files.get(id);
        const item: CardAttachment = { id, name: String(fields.name), kind: fields.file ? "file" : "link",
          ...(existing?.trelloDelete && { trelloDelete: true }) };
        if (typeof fields.url === "string") item.url = fields.url;
        if (fields.file && (!existing || existing.trelloFile) && typeof fields.download === "string" && link.ids[cardId] && link.ids[key]) {
          item.trelloFile = { cardId: link.ids[cardId], attachmentId: link.ids[key], downloadUrl: fields.download, connectionId: link.connectionId };
        }
        files.set(id, item);
      }
      if (files.size || prior?.attachments) card.attachments = [...files.values()];
      const notes = new Map((prior?.comments ?? []).map((comment) => [comment.id, comment]));
      for (const [key, { fields }] of byKind("comment", cardId)) {
        const id = key.slice(key.indexOf(":comment:") + ":comment:".length);
        const existing = notes.get(id);
        const note: CardComment = { ...existing, id, author: "me", text: String(fields.name), at: String(fields.at) };
        if ((!existing || existing.trelloAuthor) && typeof fields.author === "string") note.trelloAuthor = fields.author;
        if (typeof fields.authorId === "string") note.trelloAuthorId = fields.authorId;
        notes.set(id, note);
      }
      if (notes.size || prior?.comments) card.comments = [...notes.values()].sort((a, b) => a.at.localeCompare(b.at));
      return card;
    });
    for (const [index, card] of (prior?.cards ?? []).entries()) {
      if (card.name === "---") column.cards.splice(index, 0, card);
    }
    return column;
  });
}

export async function syncTrelloBoard(options: {
  board: Board;
  link: TrelloLink;
  choices: ConflictChoices;
  checkpoint: () => Promise<void>;
  request?: TrelloRequest;
  refreshComments?: boolean;
}) {
  const { board, link, choices, checkpoint, request = requestForTrelloConnection(options.link.connectionId) } = options;
  if (link.pending) throw new Error(`A Trello ${link.pending.kind} creation was interrupted. Check Trello for the item before retrying.`);
  const fullComments = options.refreshComments || !link.commentRefreshAt || Date.now() - link.commentRefreshAt > 120_000;
  const [data, commentFeed, viewer] = await Promise.all([
    readTrelloBoard(link.boardId, request), readTrelloComments(link.boardId, fullComments ? undefined : link.commentCursor, request),
    board.trelloViewerId ? undefined : request<{ id: string }>("GET", "members/me", { fields: "id" }).catch(() => undefined),
  ]);
  if (viewer?.id) board.trelloViewerId = viewer.id;
  const issues: string[] = [];
  const deleted = await applyConfirmedTrelloDeletions(board, link, request, issues);
  if (link.starterLists && !board.columns.some((column) => column.cards.length)) {
    board.columns = board.columns.filter((column) => !link.starterLists!.includes(column.id));
  }
  const local = localSnapshot(board, link.base);
  const remote = remoteSnapshot(data, link, commentFeed.comments);
  const desired: Snapshot = {};
  const conflicts: SyncConflict[] = [];
  const blocked = new Map<string, Set<string>>();
  const missing: TrelloMissingItem[] = [];
  const localOrder = new Set<string>();
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const left = local[id];
    const right = remote[id];
    const base = link.base[id];
    if (deleted.has(id) || (typeof right?.fields.parent === "string" && deleted.has(right.fields.parent))) continue;
    if (!left && base) continue;  // Only items explicitly queued can be deleted from Trello.
    if (!right && base) {
      if (left) {
        desired[id] = left;
        if ((left.kind === "card" || left.kind === "attachment" || (left.kind === "comment" && fullComments)) &&
            link.ids[id] && (left.kind === "card" || remote[String(left.fields.parent)])) {
          missing.push({ id, kind: left.kind, title: String(left.fields.name).slice(0, 100),
            cardId: left.kind === "card" ? id : String(left.fields.parent) });
        }
      }
      continue;
    }
    if ((left?.kind ?? right?.kind) === "attachment") {
      desired[id] = right ?? left!;
      continue;
    }
    if (left?.kind === "comment" || right?.kind === "comment") {
      if (!left || !right) {
        desired[id] = (left ?? right)!;
      } else {
        const name = mergedFields(id, { ...left, fields: { name: left.fields.name } }, right, base,
          choices, conflicts, { localChanged: false, remoteChanged: false }).name;
        const held = conflicts.at(-1)?.id === `${id}:name`;
        if (held) blocked.set(id, new Set(["name"]));
        desired[id] = { kind: "comment", fields: { ...right.fields, name } };
      }
      continue;
    }
    const priorConflicts = conflicts.length;
    const localChanged = siblingOrderChanged(id, local, link.base);
    const remoteChanged = localChanged && siblingOrderChanged(id, remote, link.base);
    desired[id] = left && right
      ? { kind: left.kind, fields: mergedFields(id, left, right, base, choices, conflicts, { localChanged, remoteChanged }) }
      : (left ?? right)!;
    if (localChanged && left && right && desired[id].fields.order === left.fields.order &&
        desired[id].fields.order !== right.fields.order) localOrder.add(id);
    if (conflicts.length > priorConflicts && left) {
      const fields = new Set(conflicts.slice(priorConflicts).map((conflict) => conflict.id.slice(id.length + 1)));
      if (fields.has("parent") || fields.has("order")) {
        fields.add("parent");
        fields.add("order");
      }
      blocked.set(id, fields);
    }
  }

  const priorityLabels: Partial<Record<CardPriority, string>> = {};
  for (const label of data.labels) {
    const priority = priorityForLabel(label);
    if (priority) priorityLabels[priority] ??= label.id;
  }
  let moved = false;
  for (const kind of kinds) {
    const entities = Object.entries(desired).filter(([, entity]) => entity.kind === kind);
    entities.sort(([, a], [, b]) => Number(a.fields.order ?? 0) - Number(b.fields.order ?? 0));
    for (const [id, { fields }] of entities) {
      const previous = remote[id]?.fields;
      if (!previous && link.base[id]) continue;
      if (kind === "attachment" && previous) continue;
      if (kind === "comment" && fields.author && (!previous || fields.authorId !== board.trelloViewerId)) continue;
      if (kind === "attachment" && !previous && fields.download) {
        issues.push(`Reattach “${fields.name}” to send it to the new Trello card.`);
        continue;
      }
      const conflictsForItem = blocked.get(id);
      const parent = conflictsForItem?.has("parent") ? previous?.parent : fields.parent;
      if (typeof parent === "string" && !remote[parent]) continue;
      const patch = Object.fromEntries(Object.entries(fields).filter(([field, value]) =>
        !conflictsForItem?.has(field) && !same(value, previous?.[field])));

      const movement = !conflictsForItem?.has("order") && typeof fields.order === "number" && (!previous || "parent" in patch || localOrder.has(id));
      let position: Field | undefined;
      if (movement) {
        const peers = entities.filter(([, entity]) => entity.fields.parent === parent);
        const index = peers.findIndex(([peer]) => peer === id);
        const peerPosition = ([peer]: [string, Entity]) => remote[peer]?.fields.parent === parent ? remote[peer]?.pos : undefined;
        const lower = peers.slice(0, index).reverse().map(peerPosition).find((pos) => pos !== undefined);
        const upper = peers.slice(index + 1).map(peerPosition).find((pos) => pos !== undefined && (lower === undefined || pos > lower));
        position = lower !== undefined && upper !== undefined ? (lower + upper) / 2
          : lower !== undefined ? lower + 65536 : upper !== undefined ? upper / 2 : 65536;
        moved = true;
      } else {
        delete patch.order;
      }
      let priorityLabel: string | undefined;
      if (kind === "card" && ("labels" in patch || "priority" in patch)) {
        const priority = (conflictsForItem?.has("priority") ? previous?.priority : fields.priority) as CardPriority | null;
        if (priority && Object.hasOwn(priorityColors, priority)) {
          priorityLabel = priorityLabels[priority];
          if (!priorityLabel) {
            // Recover a label after a timed-out creation by reading the board labels before retrying.
            const fresh = await request<TrelloLabel[]>("GET", `boards/${link.boardId}/labels`,
              { fields: "name,color", limit: "1000" });
            const label = fresh.find((entry) => entry.name === priorityName(priority)) ??
              await request<TrelloLabel>("POST", "labels", { idBoard: link.boardId, name: priorityName(priority), color: priorityColors[priority] });
            if (!label.id) throw new Error("Trello did not confirm the priority label.");
            priorityLabel = priorityLabels[priority] = label.id;
          }
        }
        patch.labels = (conflictsForItem?.has("labels") ? previous?.labels : fields.labels) ?? [];
      }
      if (kind === "comment" && previous && !("name" in patch)) continue;
      if (!Object.keys(patch).length) continue;
      if (!link.ids[id]) {
        link.pending = { localId: id, kind, fields };
        await checkpoint();
      }
      const creating = !link.ids[id];
      let result: { id: string };
      try {
        result = await writeEntity(request, link, id, kind, patch, parent, position, previous?.parent, priorityLabel);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const definitive = /^(Trello rejected|Trello could not find|Trello rate limit|Trello returned HTTP 4|Attachment file is missing|Attachment is outside|Invalid attachment|Invalid file name|Invalid Kanri attachment|Invalid Trello attachment|Missing Trello attachment|Only HTTP)/.test(message);
        if (creating && definitive) {
          delete link.pending;
          await checkpoint();
          if (kind === "attachment" && !/^(Trello rejected|Trello rate limit)/.test(message)) {
            issues.push(`Could not sync “${fields.name}”: ${message}`);
            continue;
          }
        }
        throw error;
      }
      if (link.pending) {
        if (!result.id) throw new Error("Trello did not confirm the new item’s identity.");
        link.ids[id] = result.id;
        link.base[id] = { kind, fields: { ...fields,
          ...(fields.closed && { closed: false }), ...(kind === "card" && { members: [] }) } };
        delete link.pending;
        await checkpoint();
      }
      if (kind === "card" && Array.isArray(patch.members) &&
          (patch.members.length || (Array.isArray(previous?.members) && previous.members.length))) {
        try {
          fields.members = await updateCardMembers(request, link.ids[id], previous?.members, patch.members);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          issues.push(`Could not sync assignees on “${fields.name}”: ${message}`);
          const held = (blocked.get(id) ?? new Set<string>());
          held.add("members");
          blocked.set(id, held);
        }
      }
      if (creating && fields.closed) {
        await writeEntity(request, link, id, kind, { closed: true }, parent, undefined);
      }
      remote[id] = { kind, fields: { ...previous, ...fields }, pos: typeof position === "number" ? position : remote[id]?.pos };
      for (const field of conflictsForItem ?? []) {
        if (previous && field in previous) remote[id].fields[field] = previous[field];
        else delete remote[id].fields[field];
      }
    }
  }

  if (moved) {
    const storedOrder = remoteSnapshot(await readTrelloBoard(link.boardId, request), link);
    for (const [id, entity] of Object.entries(desired)) {
      if (!blocked.get(id)?.has("order") && typeof storedOrder[id]?.fields.order === "number") {
        entity.fields.order = storedOrder[id].fields.order;
      }
    }
  }
  const nextBase = { ...link.base };
  for (const [id, entity] of Object.entries(desired)) {
    const baseline = { ...entity.fields };
    const prior = link.base[id]?.fields;
    for (const field of blocked.get(id) ?? []) {
      if (prior && field in prior) baseline[field] = prior[field];
      else delete baseline[field];
      if (field in local[id].fields) entity.fields[field] = local[id].fields[field];
      else delete entity.fields[field];
    }
    if ((entity.kind !== "attachment" && entity.kind !== "comment") || link.ids[id]) {
      nextBase[id] = { kind: entity.kind, fields: baseline };
    }
  }
  applySnapshot(board, desired, link);
  applyTrelloPreviews(board, data, link);
  const selectedTitle = choices[`board:${board.id}:name`];
  if (board.title !== data.board.name) {
    if (board.title === link.boardTitle || (selectedTitle?.local === board.title &&
        selectedTitle.remote === data.board.name && selectedTitle.choice === "remote")) {
      board.title = data.board.name;
      link.boardTitle = board.title;
    } else if (data.board.name === link.boardTitle || (selectedTitle?.local === board.title &&
        selectedTitle.remote === data.board.name && selectedTitle.choice === "local")) {
      try {
        await request("PUT", `boards/${link.boardId}`, { name: board.title });
        link.boardTitle = board.title;
      } catch {
        issues.push("Could not rename the Trello board. Check your board permissions.");
      }
    } else {
      conflicts.push({ id: `board:${board.id}:name`, label: "Board name", local: board.title, remote: data.board.name });
    }
  } else {
    link.boardTitle = board.title;
  }
  let prefs = data.board.prefs;
  if (board.trelloBackgroundRequest && trelloBackgroundColors.includes(board.trelloBackgroundRequest)) {
    try {
      if (prefs?.background !== board.trelloBackgroundRequest) {
        const updated = await request<{ prefs?: typeof prefs }>("PUT", `boards/${link.boardId}`, {
          "prefs/background": board.trelloBackgroundRequest,
        });
        prefs = updated.prefs ?? prefs;
      }
      delete board.trelloBackgroundRequest;
    } catch {
      issues.push("Could not change the Trello board background.");
    }
  }
  if (prefs) {
    const color = /^#[a-f\d]{6}$/i.test(prefs.backgroundColor ?? "") ? prefs.backgroundColor! : undefined;
    const image = /^https:\/\/trello-backgrounds\.s3\.amazonaws\.com\/[a-z0-9_/%.-]+$/i.test(prefs.backgroundImage ?? "")
      ? prefs.backgroundImage! : undefined;
    board.trelloBackground = color || image ? { color, image } : undefined;
  }
  await syncTrelloCustomFields({
    board, link, definitions: data.board.customFields, remoteCards: data.cards,
    choices, conflicts, issues, request, checkpoint,
  });
  for (const card of board.columns.flatMap((column) => column.cards)) {
    if (!card.id || card.trelloCoverRequest === undefined) continue;
    const remoteId = link.ids[card.id];
    const coverId = card.trelloCoverRequest === null ? null : link.ids[attachmentKey(card.id, card.trelloCoverRequest)];
    if (!remoteId || coverId === undefined) continue;
    if ((card.trelloCoverAttachmentId ?? null) !== coverId) {
      try {
        await request("PUT", `cards/${remoteId}`, { idAttachmentCover: coverId });
      } catch {
        issues.push(`Could not update the Trello cover on “${card.name}”.`);
        continue;
      }
    }
    card.trelloCoverAttachmentId = coverId ?? undefined;
    delete card.trelloCoverRequest;
  }
  await syncKanriProjectData({ board, link, description: data.board.desc ?? "", request, choices, conflicts, issues });
  if (commentFeed.latest) link.commentCursor = commentFeed.latest;
  if (fullComments) link.commentRefreshAt = Date.now();
  board.trelloMembers = [...(data.members ?? [])].sort((a, b) => (a.fullName || a.username || "").localeCompare(b.fullName || b.username || ""));
  link.base = nextBase;
  delete link.starterLists;
  return { conflicts, issues, missing, checkedCommentHistory: Boolean(fullComments), board };
}

export async function inspectPendingCreation(link: TrelloLink) {
  const pending = link.pending;
  if (!pending) return [];
  const checkedLink: TrelloLink = { ...link, ids: { ...link.ids } };
  const existing = new Set(Object.keys(link.ids));
  const request = requestForTrelloConnection(link.connectionId);
  const [board, comments] = await Promise.all([
    readTrelloBoard(link.boardId, request), pending.kind === "comment" ? readTrelloComments(link.boardId, link.commentCursor, request) : undefined,
  ]);
  const remote = remoteSnapshot(board, checkedLink, comments?.comments);
  return Object.entries(remote).filter(([id, entity]) => !existing.has(id) && entity.kind === pending.kind &&
    Object.entries(pending.fields).every(([field, value]) => field === "order" ||
      (pending.kind === "comment" && (field === "at" || field === "author" || field === "authorId")) ||
      (pending.kind === "attachment" && field === "download") ||
      (field === "closed" && entity.fields.closed === false) || same(value, entity.fields[field])))
    .map(([id]) => checkedLink.ids[id]);
}
