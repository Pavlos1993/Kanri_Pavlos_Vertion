import type { Board } from "@/types/kanban-types";

export interface BoardSnapshot {
  at: string;
  board: Board;
  reason?: "automatic" | "checkpoint" | "deleted";
}

export const snapshotKey = "boardRecovery:v1";
const retentionMs = 30 * 24 * 60 * 60_000;
const intervalMs = 5 * 60_000;
const maxBytes = 20 * 1024 * 1024;
const sizes = new WeakMap<BoardSnapshot, number>();
const encoder = new TextEncoder();

export function activeSnapshots(history: BoardSnapshot[], now = Date.now()) {
  const cutoff = now - retentionMs;
  return history.filter((snapshot) => Date.parse(snapshot.at) >= cutoff);
}

function boardContent(board: Board) {
  const { lastEdited: _lastEdited, ...content } = board;
  return JSON.stringify(content);
}

export function collectSnapshots(
  history: BoardSnapshot[], previous: Board[], next: Board[], force: boolean, now = Date.now()
): BoardSnapshot[] {
  const retained = activeSnapshots(history, now);
  const nextById = new Map(next.map((board) => [board.id, board]));
  const latest = new Map<string, BoardSnapshot>();
  for (const snapshot of retained) {
    if (!latest.has(snapshot.board.id)) latest.set(snapshot.board.id, snapshot);
  }

  const at = new Date(now).toISOString();
  const additions: BoardSnapshot[] = [];
  for (const board of previous) {
    const current = nextById.get(board.id);
    const last = latest.get(board.id);
    if (!force && current && last && now - Date.parse(last.at) < intervalMs) continue;

    const before = boardContent(board);
    if (current && boardContent(current) === before) continue;
    if (last && boardContent(last.board) === before && (current || last.reason === "deleted")) continue;
    additions.push({ at, board, reason: !current ? "deleted" : force ? "checkpoint" : "automatic" });
  }
  if (!additions.length) return retained.length === history.length ? history : retained;

  const bounded: BoardSnapshot[] = [];
  let bytes = 0;
  for (const snapshot of [...additions, ...retained]) {
    const size = sizes.get(snapshot) ?? encoder.encode(JSON.stringify(snapshot)).length;
    sizes.set(snapshot, size);
    if (bytes + size > maxBytes) continue;
    bounded.push(snapshot);
    bytes += size;
    if (bounded.length === 100) break;
  }
  return bounded;
}
