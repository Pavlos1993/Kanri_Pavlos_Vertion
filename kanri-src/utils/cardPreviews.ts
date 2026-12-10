import { invoke } from "@tauri-apps/api/core";
import type { Card, CardAttachment } from "../types/kanban-types";

export function isPreviewableAttachment(file: CardAttachment) {
  return Boolean(file.trelloPreview ||
    (file.kind === "file" && !file.trelloFile && /\.(avif|gif|heic|heif|jpe?g|png|tiff?|webp)$/i.test(file.name)));
}

export function cardPreviewAttachment(card: Card): CardAttachment | undefined {
  const files = card.attachments ?? [];
  const requested = files.find((file) => file.id === card.trelloCoverRequest);
  if (card.trelloCoverRequest === null) return;
  if (requested) return requested;
  const cover = files.find((file) => file.trelloPreview?.attachmentId === card.trelloCoverAttachmentId && file.trelloPreview);
  return cover ?? files.find(isPreviewableAttachment);
}

const active = new Map<string, Promise<ArrayBuffer>>();
const waiting: Array<() => void> = [];
let running = 0;

export function loadCardPreview(file: CardAttachment): Promise<ArrayBuffer> {
  const remote = file.trelloPreview;
  const key = remote ? `trello:${remote.connectionId ?? "legacy"}:${remote.id}` : `local:${file.id}:${file.name}`;
  const existing = active.get(key);
  if (existing) return existing;
  const request = new Promise<ArrayBuffer>((resolve, reject) => {
    const start = () => {
      running++;
      const load = remote
        ? invoke<ArrayBuffer>("trello_attachment_preview", {
          cardId: remote.cardId, attachmentId: remote.attachmentId, previewId: remote.id, previewUrl: remote.url, connectionId: remote.connectionId,
        })
        : invoke<ArrayBuffer>("local_attachment_preview", { id: file.id, name: file.name });
      load.then(resolve, reject).finally(() => {
        active.delete(key);
        running--;
        waiting.shift()?.();
      });
    };
    if (running < 4) start();
    else waiting.push(start);
  });
  active.set(key, request);
  return request;
}
