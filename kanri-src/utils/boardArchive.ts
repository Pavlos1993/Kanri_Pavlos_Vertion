import type { Board } from "@/types/kanban-types";

export const archiveRetentionDays = 30;
const archiveRetentionMs = archiveRetentionDays * 24 * 60 * 60 * 1000;

export function pruneBoardArchive(board: Board, now = Date.now()): Board {
  const cutoff = now - archiveRetentionMs;
  const expired = (archivedAt?: string) =>
    Boolean(archivedAt && Date.parse(archivedAt) <= cutoff);
  let changed = false;
  const columns = board.columns.flatMap((column) => {
    if (expired(column.archivedAt)) {
      changed = true;
      return [];
    }
    const cards = column.cards.filter((card) => !expired(card.archivedAt));
    if (cards.length === column.cards.length) return [column];
    changed = true;
    return [{ ...column, cards }];
  });
  return changed ? { ...board, columns } : board;
}

export interface ArchiveDeletion {
  boardId: string;
  columnId: string;
  cardId?: string;
}

export function removeFromBoardArchive(board: Board, target: ArchiveDeletion): Board {
  if (board.id !== target.boardId) return board;
  const column = board.columns.find((entry) => entry.id === target.columnId);
  if (!column) return board;
  if (!target.cardId) {
    return column.archivedAt
      ? { ...board, columns: board.columns.filter((entry) => entry !== column) }
      : board;
  }
  const card = column.cards.find((entry) => entry.id === target.cardId);
  if (!card?.archivedAt) return board;
  return {
    ...board,
    columns: board.columns.map((entry) => entry === column
      ? { ...column, cards: column.cards.filter((item) => item !== card) }
      : entry),
  };
}
