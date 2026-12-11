import type { Board, Card, CardColumnVisit, Column } from "@/types/kanban-types";

export function cardColumnHistory(card: Card, column: Pick<Column, "id" | "title">): CardColumnVisit[] {
  if (card.columnVisits?.length) return card.columnVisits;
  return (card.activity ?? [])
    .filter((entry) => entry.action === "moved" && entry.detail && Number.isFinite(Date.parse(entry.at)))
    .slice().reverse()
    .map((entry) => ({
      at: entry.at,
      title: entry.detail!,
      columnId: entry.detail === column.title ? column.id : undefined,
    }));
}

export function recordColumnEntry(card: Card, column: Pick<Column, "id" | "title">, at = new Date().toISOString()) {
  const visits = cardColumnHistory(card, column);
  if (visits.at(-1)?.columnId === column.id && card.columnVisits?.length) return;
  card.columnVisits = [...visits, { at, columnId: column.id, title: column.title }];
}

export function recordBoardColumnChanges(next: Board, previous: Board, at = new Date().toISOString()) {
  const before = new Map(previous.columns.flatMap((column) =>
    column.cards.map((card) => [card.id, column.id] as const)));
  for (const column of next.columns) {
    for (const card of column.cards) {
      if (!card.id || card.archivedAt || card.name === "---") continue;
      const previousColumn = before.get(card.id);
      if (previousColumn && previousColumn !== column.id) {
        recordColumnEntry(card, column, at);
      } else if (!previousColumn && !card.columnVisits?.length && card.activity?.[0]?.action === "created") {
        recordColumnEntry(card, column, card.activity[0].at);
      }
    }
  }
}

export function formatColumnDuration(milliseconds: number) {
  const minutes = Math.max(0, Math.floor(milliseconds / 60_000));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return `${days}d ${hours % 24}h`;
  if (hours) return `${hours}h ${minutes % 60}m`;
  return minutes ? `${minutes}m` : "Less than a minute";
}
