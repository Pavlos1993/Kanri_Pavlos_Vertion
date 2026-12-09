import { z } from "zod";
import type { Board } from "@/types/kanban-types";
import { generateUniqueID } from "@/utils/idGenerator";

const cardSchema = z.object({
  title: z.string().trim().min(1).max(160).refine((value) => value !== "---"),
  description: z.string().trim().max(1500),
  checklist: z.array(z.string().trim().min(1).max(250)).max(12),
  dueDate: z.string().date().nullable(),
});

export const boardDraftSchema = z.object({
  title: z.string().trim().min(1).max(160),
  linkedCardRules: z.array(z.object({
    sourceListIndex: z.number().int().min(0).max(7),
    destinationListIndex: z.number().int().min(0).max(7),
    template: cardSchema,
  })).max(8).optional(),
  columns: z.array(z.object({
    title: z.string().trim().min(1).max(100),
    cards: z.array(cardSchema).max(40),
  })).min(1).max(8),
}).refine((draft) => draft.columns.reduce((total, column) => total + column.cards.length, 0) <= 40);

export const plannerReplySchema = z.object({
  reply: z.string().trim().min(1).max(8000),
  draft: boardDraftSchema.nullable(),
  suggestGitHistory: z.boolean().optional(),
  suggestMap: z.boolean().optional(),
});

export type BoardDraft = z.infer<typeof boardDraftSchema>;
export type DraftCard = z.infer<typeof cardSchema>;

export function draftToBoard(input: BoardDraft, id: string): Board {
  const draft = boardDraftSchema.parse(input);
  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const makeCard = (card: DraftCard) => ({
    id: generateUniqueID(),
    name: card.title,
    description: card.description ? `<p>${escape(card.description).replace(/\r?\n/g, "<br>")}</p>` : "",
    dueDate: card.dueDate ? new Date(`${card.dueDate}T23:59:00`).toISOString() : undefined,
    tasks: card.checklist.map((name) => ({ id: generateUniqueID(), name, finished: false })),
  });
  const columns = draft.columns.map((column) => ({
    id: generateUniqueID(), title: column.title, cards: column.cards.map(makeCard),
  }));
  const board: Board = { id, title: draft.title, lastEdited: new Date().toISOString(), columns };
  for (const rule of draft.linkedCardRules ?? []) {
    const source = columns[rule.sourceListIndex];
    const destination = columns[rule.destinationListIndex];
    if (!source || !destination || source === destination) continue;
    const template = makeCard(rule.template);
    (board.cardTemplates ??= []).push(template);
    (board.linkedCardRules ??= []).push({
      id: generateUniqueID(), sourceListId: source.id, destinationListId: destination.id, templateId: template.id,
    });
  }
  return board;
}
