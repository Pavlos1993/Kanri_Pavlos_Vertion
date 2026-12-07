import type { Board } from "../types/kanban-types";
import type { TrelloLink, TrelloRequest } from "./trelloSync";

export async function applyConfirmedTrelloDeletions(
  board: Board, link: TrelloLink, request: TrelloRequest, issues: string[],
) {
  const removed = new Set<string>();
  const remove = async (id: string, endpoint: string | undefined, title: string) => {
    if (endpoint) {
      try {
        await request("DELETE", endpoint);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.startsWith("Trello could not find")) {
          issues.push(`Could not delete “${title}” from Trello: ${message}`);
          return false;
        }
      }
    }
    removed.add(id);
    return true;
  };
  for (const column of board.columns) {
    for (const card of [...column.cards]) {
      if (!card.id) continue;
      const remote = link.ids[card.id];
      const root = remote ? `cards/${remote}` : undefined;
      if (card.trelloDelete && await remove(card.id, root, card.name)) {
        column.cards = column.cards.filter((entry) => entry.id !== card.id);
        continue;
      }
      for (const attachment of [...(card.attachments ?? [])]) {
        if (!attachment.trelloDelete) continue;
        const id = `${card.id}:attachment:${attachment.id}`;
        const remoteId = link.ids[id];
        if (await remove(id, root && remoteId ? `${root}/attachments/${remoteId}` : undefined, attachment.name)) {
          card.attachments = card.attachments?.filter((item) => item.id !== attachment.id);
        }
      }
      for (const comment of [...(card.comments ?? [])]) {
        if (!comment.trelloDelete || comment.author !== "me" || comment.request || comment.inReplyTo) continue;
        const id = `${card.id}:comment:${comment.id}`;
        const remoteId = link.ids[id];
        if (await remove(id, root && remoteId ? `${root}/actions/${remoteId}/comments` : undefined, "comment")) {
          card.comments = card.comments?.filter((item) => item.id !== comment.id);
        }
      }
    }
  }
  return removed;
}

export interface TrelloMissingItem {
  id: string;
  kind: "card" | "attachment" | "comment";
  title: string;
  cardId: string;
}

export function removeMissingLocalCopy(board: Board, item: TrelloMissingItem) {
  for (const column of board.columns) {
    const card = column.cards.find((entry) => entry.id === item.cardId);
    if (!card) continue;
    if (item.kind === "card") column.cards = column.cards.filter((entry) => entry !== card);
    if (item.kind === "attachment") {
      card.attachments = card.attachments?.filter((entry) => `${card.id}:attachment:${entry.id}` !== item.id);
    }
    if (item.kind === "comment") {
      card.comments = card.comments?.filter((entry) => `${card.id}:comment:${entry.id}` !== item.id);
    }
    return;
  }
}
