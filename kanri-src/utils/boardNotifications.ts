import type { Board, Card, Column } from "@/types/kanban-types";

export const deadlineReminderOptions = [
  { value: "off", label: "Off" },
  { value: "0", label: "At deadline" },
  { value: "15", label: "15 minutes before" },
  { value: "60", label: "1 hour before" },
  { value: "1440", label: "1 day before" },
];

export interface DeadlineNotification {
  id: string;
  cardId?: Card["id"];
  columnId: Column["id"];
  title: string;
  dueAt: string;
  kind?: "agent_reply";
  boardAgent?: boolean;
  read: boolean;
}

export interface BoardNotifications {
  defaultReminder: string;
  desktop: boolean;
  inbox: DeadlineNotification[];
}

export function notificationStorageKey(boardId: Board["id"]) {
  return `notifications:${boardId}`;
}
