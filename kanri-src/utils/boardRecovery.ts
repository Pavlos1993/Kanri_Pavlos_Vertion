import type { Board } from "@/types/kanban-types";

export interface BoardSnapshot {
  at: string;
  board: Board;
}

export const snapshotKey = "boardRecovery:v1";
const retentionMs = 30 * 24 * 60 * 60_000;
const intervalMs = 5 * 60_000;
const maxBytes = 20 * 1024 * 1024;

export function collectSnapshots(
  history: BoardSnapshot[], previous: Board[], next: Board[], force: boolean, now = Date.now()
): BoardSnapshot[] {
  const nextById = new Map(next.map((board) => [board.id, board]));
  const recent = new Set(history.filter(({ at }) => now - Date.parse(at) < intervalMs).map(({ board }) => board.id));
  const additions = previous.flatMap((board) => {
    const current = nextById.get(board.id);
    if ((!force && current && recent.has(board.id)) || JSON.stringify(current) === JSON.stringify(board)) return [];
    return [{ at: new Date(now).toISOString(), board }];
  });
  if (!additions.length) return history;

  let bytes = 0;
  const encoder = new TextEncoder();
  return [...additions, ...history].filter((snapshot) => {
    if (now - Date.parse(snapshot.at) > retentionMs) return false;
    const size = encoder.encode(JSON.stringify(snapshot)).length;
    if (bytes + size > maxBytes) return false;
    bytes += size;
    return true;
  }).slice(0, 100);
}
