import type { Board, Card, Column, LinkedCardRule, LinkedCardTitleMode } from "@/types/kanban-types";
import { instantiateCard } from "@/utils/cardFeatures";

export const linkedCardTitleModes: Array<{ value: LinkedCardTitleMode; label: string }> = [
  { value: "parent-template", label: "Parent card + template name" },
  { value: "automation", label: "Automation name" },
  { value: "parent", label: "Parent card title" },
  { value: "parent-automation", label: "Parent card + automation name" },
  { value: "automation-parent", label: "Automation name + parent card" },
];

export function linkedCardTitle(
  rule: Pick<LinkedCardRule, "name" | "titleMode">, parentTitle: string, templateName: string,
) {
  const configuredName = rule.name?.trim();
  const name = configuredName && configuredName !== "---" ? configuredName : templateName;
  const titles = {
    "parent-template": `${parentTitle} — ${templateName}`,
    automation: name,
    parent: parentTitle,
    "parent-automation": `${parentTitle} — ${name}`,
    "automation-parent": `${name} — ${parentTitle}`,
  };
  return (titles[rule.titleMode ?? "parent-template"] ?? titles["parent-template"]).slice(0, 1000);
}

export function createLinkedCards(board: Board, previous: Pick<Board, "columns">) {
  const rules = board.linkedCardRules;
  if (!rules?.length) return;
  const priorLists = new Map(previous.columns.flatMap((column) =>
    column.cards.map((card) => [card.id, column.id] as const)
  ));
  const lists = new Map(board.columns.filter((column) => !column.archivedAt)
    .map((column) => [column.id, column]));
  const additions: Array<{ list: Column; card: Card }> = [];
  for (const rule of rules) {
    const source = lists.get(rule.sourceListId);
    const destination = lists.get(rule.destinationListId);
    const template = board.cardTemplates?.find((card) => card.id === rule.templateId);
    if (!source || !destination || source === destination || !template) continue;
    for (const card of source.cards) {
      if (!card.id || card.archivedAt || card.name === "---" || priorLists.get(card.id) === source.id ||
          card.appliedLinkedCardRules?.includes(rule.id)) continue;
      const followUp = instantiateCard(template, "template");
      followUp.name = linkedCardTitle(rule, card.name, template.name);
      followUp.parentCardId = card.id;
      card.appliedLinkedCardRules = [...(card.appliedLinkedCardRules ?? []), rule.id];
      additions.push({ list: destination, card: followUp });
    }
  }
  for (const { list, card } of additions) list.cards.push(card);
}

export function validLinkedCardRule(board: Board, rule: LinkedCardRule) {
  const available = (id: string) => board.columns.some((column) => column.id === id && !column.archivedAt);
  const duplicate = board.linkedCardRules?.some((existing) =>
    existing.id !== rule.id && existing.sourceListId === rule.sourceListId &&
    existing.destinationListId === rule.destinationListId && existing.templateId === rule.templateId &&
    (existing.name || "") === (rule.name || "") &&
    (existing.titleMode ?? "parent-template") === (rule.titleMode ?? "parent-template"));
  return !duplicate && rule.sourceListId !== rule.destinationListId && available(rule.sourceListId) &&
    available(rule.destinationListId) && Boolean(board.cardTemplates?.some((card) => card.id === rule.templateId));
}
