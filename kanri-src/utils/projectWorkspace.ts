import { z } from "zod";

export const projectKinds = ["board", "trip", "notebook", "milestones", "routine"] as const;
export type ProjectKind = typeof projectKinds[number];
export const projectKindSchema = z.enum(projectKinds);
const title = z.string().trim().min(1).max(160);
const id = z.string().min(1);
export const projectPageSchema = z.object({ id, title, text: z.string().max(16000) });
export const milestoneSchema = z.object({ id, title, date: z.string().date().optional(), cards: z.array(id) });
const routineItem = z.object({ id, title });
const routineCheck = routineItem.extend({ done: z.boolean() });
export const routineSchema = z.object({
  cadence: z.enum(["daily", "weekly", "monthly"]),
  items: z.array(routineItem).max(100),
  current: z.object({ period: z.string().date(), checks: z.array(routineCheck).max(100) }).optional(),
  history: z.array(z.object({
    period: z.string().date(), finished: z.string(), checks: z.array(routineCheck).max(100),
  })).max(60),
});
export type ProjectPage = z.infer<typeof projectPageSchema>;
export type Milestone = z.infer<typeof milestoneSchema>;
export type Routine = z.infer<typeof routineSchema>;
