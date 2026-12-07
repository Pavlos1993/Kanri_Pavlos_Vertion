import { invoke } from "@tauri-apps/api/core";
import type { CardAttachment } from "@/types/kanban-types";
import { generateUniqueID } from "@/utils/idGenerator";

export async function pickCardFile(): Promise<CardAttachment | undefined> {
  const id = generateUniqueID();
  const name = await invoke<string | null>("pick_card_attachment", { id });
  if (name) return { id, name, kind: "file" };
}

export function openCardAttachment(attachment: CardAttachment) {
  if (attachment.trelloFile) {
    return invoke("trello_open_attachment", attachment.trelloFile);
  }
  return attachment.kind === "link"
    ? invoke("open_card_link", { url: attachment.url })
    : invoke("open_card_attachment", { id: attachment.id, name: attachment.name });
}
