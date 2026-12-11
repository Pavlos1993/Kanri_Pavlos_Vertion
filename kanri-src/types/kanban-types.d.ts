import type { ProjectNote } from "@/utils/projectNotes";
import type { CardTimeBlock } from "@/utils/cardTimeBlock";
import type { Milestone, ProjectKind, ProjectPage, Routine } from "@/utils/projectWorkspace";
/* SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>

SPDX-License-Identifier: GPL-3.0-or-later

Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2025 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

export interface GitHistorySettings {
  repository: string | null;
  openByDefault: boolean;
}

export interface BoardPlace {
  group?: string;
  id: string;
  name: string;
  lat: number;
  lng: number;
  cardId?: string;
}

export type RouteMode = "driving" | "walking";

export interface BoardRouteStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  placeId?: string;
  cardId?: string;
  visitDate?: string;
  stayMinutes?: number;
}

export interface RouteEstimate {
  distance: number;
  duration: number;
  path: [number, number][];
  legs: Array<{ distance: number; duration: number }>;
}

export interface BoardRoute {
  id: string;
  name: string;
  mode: RouteMode;
  stops: BoardRouteStop[];
  estimate?: RouteEstimate;
  importedPath?: [number, number][];
  startsAt?: string;
  finishBy?: string;
}

export interface TrelloMember {
  id: string;
  avatarUrl?: string | null;
  fullName: string;
  username?: string;
}

export interface CardWorkflowButton {
  id: string;
  name: string;
  listId?: string;
  assignee?: "me" | "agent" | "both" | "none";
  dueInDays?: number;
  agentInstruction?: string;
}

export type LinkedCardTitleMode = "parent-template" | "automation" | "parent" | "parent-automation" | "automation-parent";

export interface LinkedCardRule {
  id: string;
  sourceListId: string;
  destinationListId: string;
  templateId: string;
  name?: string;
  titleMode?: LinkedCardTitleMode;
}

export declare interface Board {
  trelloMembers?: TrelloMember[];
  trelloViewerId?: string;
  trelloBackground?: { color?: string; image?: string };
  trelloBackgroundRequest?: string;
  mapEnabled?: boolean;
  mapPlaces?: BoardPlace[];
  mapRoutes?: BoardRoute[];
  gitHistory?: GitHistorySettings;
  background?: BackgroundSettings | null;
  columns: Array<Column>;
  id: string;
  lastEdited?: Date | string;
  projectDeadline?: string;
  title: string;
  globalTags?: Array<Tag> | null;
  customFields?: CustomField[];
  cardTemplates?: Card[];
  linkedCardRules?: LinkedCardRule[];
  cardWorkflowButtons?: CardWorkflowButton[];
  projectNotes?: string;
  projectNotebook?: ProjectNote[];
  projectGoal?: string;
  projectKind?: ProjectKind;
  projectPages?: ProjectPage[];
  milestones?: Milestone[];
  routine?: Routine;
  agentName?: string;
  agentConversation?: CardComment[];
  handledAgentReplies?: string[];
  agentJobResults?: Record<string, AgentJobResult>;
  workflow?: { completeChecklist?: boolean; checklistDestination?: string; completionDestination?: string };
}

export declare interface BackgroundSettings {
  photoCredit?: { photographer: string; url: string; license?: string };
  blur: string;
  brightness: string;
  src: string;
}

export type ListCelebration = "fireworks" | "confetti";

export declare interface Column {
  celebration?: ListCelebration;
  startDateOnArrival?: boolean;
  cards: Array<Card>;
  archivedAt?: string;
  id: string;
  title: string;
}

export declare interface Task {
  checklistId?: string;
  dueDate?: string;
  trelloMemberId?: string;
  finished: boolean;
  id?: string;
  name: string;
}

export declare interface Tag {
  id?: string;
  text: string;
  style?: string;
  color?: string | null;
}

export interface CardAttachment {
  trelloDelete?: boolean;
  id: string;
  name: string;
  kind: "file" | "link";
  url?: string;
  trelloFile?: { cardId: string; attachmentId: string; downloadUrl: string; connectionId?: string };
  trelloPreview?: { cardId: string; attachmentId: string; id: string; url: string; connectionId?: string };
}

export interface CustomField {
  id: string;
  hidden?: boolean;
  name: string;
  kind: "text" | "number" | "checkbox" | "date" | "select";
  options?: { id: string; text: string }[];
}

export interface RepeatRule {
  anchorDay?: number;
  interval: "daily" | "weekly" | "monthly";
  nextAt: string;
}

export interface CardColumnVisit {
  at: string;
  title: string;
  columnId?: string;
}

export interface CardActivity {
  at: string;
  action: string;
  detail?: string;
}

export type CardPriority = "low" | "normal" | "high" | "urgent";

export interface AgentJobResult {
  status: "done" | "failed";
  cardId?: string;
  boardId?: string;
  message: string;
}

export type CardAssignee = "me" | "agent";

export interface CardComment {
  id: string;
  trelloAuthor?: string;
  trelloAuthorId?: string;
  trelloDelete?: boolean;
  author: CardAssignee;
  request?: boolean;
  inReplyTo?: string;
  failed?: boolean;
  text: string;
  at: string;
}

export declare interface Card {
  timeBlock?: CardTimeBlock;
  timeEntries?: CardTimeEntry[];
  columnVisits?: CardColumnVisit[];
  timerStartedAt?: string;
  projectPageId?: string;
  trelloDelete?: boolean;
  trelloCoverAttachmentId?: string;
  trelloCoverRequest?: string | null;
  trelloDescription?: { markdown: string; html: string };
  trelloMemberIds?: string[];
  parentCardId?: string;
  appliedLinkedCardRules?: string[];
  blockedBy?: string[];
  assignees?: CardAssignee[];
  agentAssignedAt?: string;
  comments?: CardComment[];
  activity?: CardActivity[];
  archivedAt?: string;
  attachments?: CardAttachment[];
  fieldValues?: Record<string, string | number | boolean>;
  reminderMinutes?: number | null;
  remindedFor?: string;
  repeat?: RepeatRule;
  color?: string;
  description?: string;
  dueDate?: Date | string | null;
  id?: string;
  isDueDateCounterRelative?: boolean;
  isDueDateCompleted?: boolean;
  name: string;
  priority?: CardPriority;
  startDate?: string;
  tasks?: Array<Task>;
  checklists?: Array<{ id: string; name: string }>;
  tags?: Array<Tag> | null;
}

export declare interface Theme {
  accent: string;
  accentDarker: string;
  bgPrimary: string;
  elevation1: string;
  elevation2: string;
  elevation3: string;
  text: string;
  textButtons: string;
  textD1: string;
  textD2: string;
  textD3: string;
  textD4: string;
}

export declare type ThemeIdentifiers = keyof typeof import("@/utils/themes").default | "custom" | "auto";

export default {
  Board,
  Card,
  Column,
  ThemeIdentifiers,
};

export interface CardTimeEntry {
  id: string;
  seconds: number;
  loggedAt: string;
}
