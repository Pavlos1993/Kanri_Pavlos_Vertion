import type { BoardDraft } from "./boardPlanner";

export type PlannerMessage = { role: "user" | "assistant"; text: string };
export type PlannerSource =
  | { name: string; text: string; imageId?: undefined; imageBytes?: undefined }
  | { name: string; imageId: string; imageBytes: number; text?: undefined };

export const plannerRequestLimit = 800_000;
export const plannerSourceLimit = 12;
export const plannerImageLimit = 5_000_000;
const maxRecentMessages = 12;

export function plannerConversation(messages: PlannerMessage[], draft: BoardDraft | null, sources: PlannerSource[]) {
  const latest = messages.at(-1);
  const recent = latest ? [latest] : [];
  const conversation = { messages: recent, draft, sources };
  const measure = () => new TextEncoder().encode(JSON.stringify(conversation)).byteLength;
  let bytes = measure();
  if (bytes <= plannerRequestLimit && messages.length > 1) {
    const first = messages[0];
    const previous = messages.slice(Math.max(1, messages.length - maxRecentMessages + 1), -1);
    // Keep the original brief when it fits, then prioritize the latest follow-up turns.
    if (first.role === "user") {
      recent.unshift(first);
      const total = measure();
      if (total <= plannerRequestLimit) bytes = total;
      else recent.shift();
    }
    const offset = recent[0] === first ? 1 : 0;
    for (const message of previous.reverse()) {
      if (recent.length >= maxRecentMessages) break;
      recent.splice(offset, 0, message);
      const total = measure();
      if (total > plannerRequestLimit) {
        recent.splice(offset, 1);
        break;
      }
      bytes = total;
    }
  }
  return { conversation, bytes, omitted: messages.length - recent.length };
}
