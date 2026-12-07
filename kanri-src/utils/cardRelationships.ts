import type { Card, Column } from "@/types/kanban-types";

export function activeCardEntries(columns: Column[], includeArchived = false) {
  return columns.filter((column) => includeArchived || !column.archivedAt).flatMap((column) =>
    column.cards.flatMap((card) =>
      card.id && (includeArchived || !card.archivedAt) && card.name !== "---"
        ? [{ id: card.id, card, column }]
        : []
    )
  );
}

export type CardEntry = ReturnType<typeof activeCardEntries>[number];
export type CardIndex = ReadonlyMap<string, CardEntry>;

export function blockedCards(index: CardIndex) {
  const blocked = new Set<string>();
  for (const { id, card } of index.values()) {
    if (!card.isDueDateCompleted && card.blockedBy?.some((key) => {
      const blocker = index.get(key);
      return blocker && !blocker.card.isDueDateCompleted;
    })) blocked.add(id);
  }
  return blocked;
}

export function closesCardCycle(index: CardIndex, from: string, to: string, field: "blockedBy" | "parentCardId") {
  const remaining = [to];
  const visited = new Set<string>();
  while (remaining.length) {
    const id = remaining.pop()!;
    if (id === from) return true;
    if (visited.has(id)) continue;
    visited.add(id);
    const card = index.get(id)?.card;
    const next = field === "blockedBy" ? card?.blockedBy : card?.parentCardId ? [card.parentCardId] : [];
    for (const key of next ?? []) remaining.push(key);
  }
  return false;
}
