import { z } from "zod";
import type { Board } from "@/types/kanban-types";

export const maxNoteTitle = 120;
export const maxNoteBody = 16_000;

export const projectNoteSchema = z.object({
  id: z.string().min(1),
  title: z.string().max(maxNoteTitle),
  body: z.string().max(maxNoteBody),
  updatedAt: z.string().datetime().optional(),
});
export type ProjectNote = z.infer<typeof projectNoteSchema>;

export function projectNotebook(board: Pick<Board, "projectNotebook" | "projectNotes">): ProjectNote[] {
  return board.projectNotebook ?? (board.projectNotes?.trim()
    ? [{ id: "legacy-project-note", title: "Project notes", body: board.projectNotes }]
    : []);
}
