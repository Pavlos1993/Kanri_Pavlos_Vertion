import type { Card, CardAssignee } from "@/types/kanban-types";

export function cardAssignees(card: Card): CardAssignee[] {
  return card.assignees ?? ["me"];
}
