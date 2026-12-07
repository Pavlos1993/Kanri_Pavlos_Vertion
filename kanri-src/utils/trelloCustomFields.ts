import type { Board, CustomField } from "../types/kanban-types";
import type { SyncConflict, TrelloLink, TrelloRequest } from "./trelloSync";

export interface TrelloField {
  id: string;
  name: string;
  type: "list" | "text" | "number" | "checkbox" | "date";
  options?: { id: string; value: { text: string }; pos?: number }[];
}

export interface TrelloFieldItem {
  idCustomField: string;
  idValue?: string;
  value?: { text?: string; number?: string; checked?: string | boolean; date?: string };
}

type Value = string | number | boolean | null;

const kind = (field: TrelloField): CustomField["kind"] => field.type === "list" ? "select" : field.type;
const supported = new Set(["list", "text", "number", "checkbox", "date"]);
const keyFor = (remoteId: string) => `trello-field:${remoteId}`;

function readValue(field: TrelloField, item?: TrelloFieldItem): Value {
  if (!item) return null;
  switch (field.type) {
    case "list": return item.idValue ?? null;
    case "checkbox": return item.value?.checked === undefined ? null
      : item.value.checked === true || item.value.checked === "true";
    case "number": {
      const raw = item.value?.number;
      return raw && Number.isFinite(Number(raw)) ? Number(raw) : null;
    }
    case "date": return item.value?.date?.slice(0, 10) ?? null;
    default: return item.value?.text ?? null;
  }
}

function writeValue(field: TrelloField, value: Value) {
  if (value === null) return { idValue: "", value: "" };
  if (field.type === "list") return { idValue: String(value) };
  if (field.type === "date") return { value: { date: `${value}T00:00:00.000Z` } };
  const key = field.type === "checkbox" ? "checked" : field.type;
  return { value: { [key]: String(value) } };
}

export async function syncTrelloCustomFields(options: {
  board: Board;
  link: TrelloLink;
  definitions: TrelloField[] | undefined;
  remoteCards: { id: string; customFieldItems?: TrelloFieldItem[] }[];
  choices: Record<string, SyncConflict & { choice: "local" | "remote" }>;
  conflicts: SyncConflict[];
  issues: string[];
  request: TrelloRequest;
  checkpoint: () => Promise<void>;
}) {
  const { board, link, definitions, remoteCards, choices, conflicts, issues, request, checkpoint } = options;
  if (!Array.isArray(definitions)) return;
  const fields = [...definitions.filter((def) => supported.has(def.type))];
  const known = (link.customFieldIds ??= {});
  const baseline = (link.customFieldValues ??= {});
  const local = [...(board.customFields ?? [])];
  const matched = new Map<string, TrelloField>();
  for (const field of local) {
    const remoteId = known[field.id] ?? (field.id.startsWith("trello-field:") ? field.id.slice(13) : undefined);
    const candidates = fields.filter((def) => kind(def) === field.kind && def.name === field.name &&
      !Object.values(known).includes(def.id));
    let remote = remoteId ? fields.find((def) => def.id === remoteId) : candidates.length === 1 ? candidates[0] : undefined;
    if (!remote && !remoteId && !field.hidden && field.kind !== "select" && !candidates.length) {
      try {
        // Refresh before POST so a previous interrupted creation can be adopted.
        const fresh = await request<TrelloField[]>("GET", `boards/${link.boardId}/customFields`);
        const sameName = fresh.filter((def) => def.type === field.kind && def.name === field.name && !Object.values(known).includes(def.id));
        if (sameName.length > 1) continue;
        remote = sameName[0] ?? await request<TrelloField>("POST", "customFields", {
          idModel: link.boardId, modelType: "board", name: field.name, type: field.kind, pos: "bottom",
        });
        if (!remote.id) throw new Error("Trello did not confirm the new field.");
        fields.push(remote);
        known[field.id] = remote.id;
        await checkpoint();
      } catch {
        issues.push(`Could not create the Trello custom field “${field.name}”. Check the board’s permissions and plan.`);
        continue;
      }
    }
    if (remote && kind(remote) === field.kind) {
      known[field.id] = remote.id;
      matched.set(field.id, remote);
    }
  }
  for (const remote of fields) {
    if ([...matched.values()].some((field) => field.id === remote.id)) continue;
    const id = keyFor(remote.id);
    known[id] = remote.id;
    matched.set(id, remote);
    local.push({ id, name: remote.name, kind: kind(remote) });
  }
  board.customFields = local.map((field) => {
    const remote = matched.get(field.id);
    if (!remote) return field;
    return { ...field, name: remote.name, options: remote.options?.slice()
      .sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0)).map((option) => ({ id: option.id, text: option.value.text })) };
  });

  const cards = new Map(remoteCards.map((card) => [card.id, card]));
  for (const card of board.columns.flatMap((column) => column.cards)) {
    if (!card.id) continue;
    const remoteId = link.ids[card.id];
    const remoteCard = cards.get(remoteId);
    if (remoteCard && !Array.isArray(remoteCard.customFieldItems)) continue;
    if (!remoteId) continue;
    const entries = new Map(remoteCard?.customFieldItems?.map((item) => [item.idCustomField, item]));
    const values = { ...card.fieldValues };
    for (const [fieldId, field] of matched) {
      const id = `custom:${card.id}:${field.id}`;
      const localValue = values[fieldId] ?? null;
      const remoteValue = readValue(field, entries.get(field.id));
      const base = baseline[id];
      let value = remoteValue;
      if (localValue !== remoteValue && localValue !== base) {
        if (remoteValue === base || (base === undefined && localValue !== null && remoteValue === null)) {
          value = localValue;
        } else if (base !== undefined || localValue !== null) {
          const choice = choices[id];
          if (choice?.local === localValue && choice.remote === remoteValue) {
            value = choice.choice === "local" ? localValue : remoteValue;
          } else {
            conflicts.push({ id, label: `${card.name} · ${field.name}`, local: localValue, remote: remoteValue });
            continue;
          }
        }
      }
      if (value !== remoteValue) {
        try {
          await request("PUT", `cards/${remoteId}/customField/${field.id}/item`, writeValue(field, value));
        } catch {
          issues.push(`Could not sync “${field.name}” on “${card.name}”.`);
          continue;
        }
      }
      baseline[id] = value;
      if (value === null) delete values[fieldId];
      else values[fieldId] = value;
    }
    if (card.fieldValues || Object.keys(values).length) card.fieldValues = values;
  }
}
