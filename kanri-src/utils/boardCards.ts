// SPDX-License-Identifier: Apache-2.0

import type { Card } from "@/types/kanban-types";

export type BoardFilter = "all" | "open" | "complete" | "overdue" | "week" | "ready" | "blocked";

export function cardDueAt(card: Card): number {
  return card.dueDate ? new Date(card.dueDate).getTime() : Number.NaN;
}

function matchesStatus(card: Card, status: string, now: number, blocked: ReadonlySet<string>): boolean {
  if (card.name === "---") return false;
  const complete = Boolean(card.isDueDateCompleted);
  if (status === "complete") return complete;
  if (status === "open") return !complete;
  if (status === "ready" || status === "blocked") {
    return !complete && Boolean(card.id) && blocked.has(card.id!) === (status === "blocked");
  }
  const due = cardDueAt(card);
  if (status === "overdue") return !complete && due < now;
  const weekEnd = new Date(now);
  weekEnd.setDate(weekEnd.getDate() + 7);
  return (
    status === "week" && !complete && due >= now && due <= weekEnd.getTime()
  );
}

const fuzzyMatch = (input: string, str: string) => {
  const inputWords = input.toLowerCase().split(/\s+/);
  const strWords = str.toLowerCase().split(/\s+/);

  let matches = 0;

  inputWords.forEach((inputWord) => {
    strWords.forEach((strWord) => {
      let inputIndex = 0;
      let strIndex = 0;
      let wordMatches = 0;

      while (inputIndex < inputWord.length && strIndex < strWord.length) {
        if (inputWord[inputIndex] === strWord[strIndex]) {
          wordMatches++;
          inputIndex++;
        }
        strIndex++;
      }

      const matchRatio = wordMatches / inputWord.length;
      if (matchRatio >= 0.6) {
        // Adjust the threshold as needed
        matches++;
      }
    });
  });

  return matches === inputWords.length;
};

export function filterBoardCards(
  cards: Card[],
  query = "",
  filter: BoardFilter = "all",
  now = Date.now(),
  blocked: ReadonlySet<string> = new Set()
): Card[] {
  const active = cards.filter((card) => !card.archivedAt);
  const candidates =
    filter === "all"
      ? active
      : active.filter((card) => matchesStatus(card, filter, now, blocked));
  const searchQuery = query.trim();
  if (!searchQuery) return candidates;

  if (searchQuery.startsWith("priority:")) {
    const priority = searchQuery.slice("priority:".length).trim().toLowerCase();
    return priority
      ? candidates.filter((card) => card.priority === priority)
      : candidates;
  }

  if (searchQuery.startsWith("status:")) {
    const status = searchQuery.slice("status:".length).trim().toLowerCase();
    if (!status) return candidates;

    return candidates.filter((card) => matchesStatus(card, status, now, blocked));
  }

  // check for name: filter
  if (searchQuery.startsWith("name:")) {
    const nameQuery = searchQuery.substring(5).trim().toLowerCase();
    if (!nameQuery) return candidates;

    return candidates.filter((card) => {
      const cardName = card.name || "";
      return cardName.toLowerCase().includes(nameQuery);
    });
  }

  // check for tag: filter
  if (searchQuery.startsWith("tag:")) {
    const tagQuery = searchQuery.substring(4).trim().toLowerCase();
    if (!tagQuery) return candidates;

    return candidates.filter((card) => {
      const cardTags = card.tags || [];
      return cardTags.some((tag) => tag.text.toLowerCase().includes(tagQuery));
    });
  }

  // check for description: filter
  if (searchQuery.startsWith("description:")) {
    const descriptionQuery = searchQuery.substring(12).trim().toLowerCase();
    if (!descriptionQuery) return candidates;

    return candidates.filter((card) => {
      const cardDescription = card.description || "";
      return cardDescription.toLowerCase().includes(descriptionQuery);
    });
  }

  // default search (name or tags)
  return candidates.filter((card) => {
    const cardName = card.name;
    const cardTags = card.tags || [];

    return (
      fuzzyMatch(searchQuery, cardName) ||
      cardTags.some((tag) => tag.text.includes(searchQuery))
    );
  });
}
