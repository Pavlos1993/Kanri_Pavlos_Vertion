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

import { z } from "zod";
import { milestoneSchema, projectKindSchema, projectPageSchema, routineSchema } from "@/utils/projectWorkspace";
import { projectNoteSchema } from "@/utils/projectNotes";
import { boardRouteSchema } from "@/utils/boardRoutes";

export const kanriThemeSchema = z.object({
  accent: z.string(),
  accentDarker: z.string(),
  bgPrimary: z.string(),
  elevation1: z.string(),
  elevation2: z.string(),
  elevation3: z.string(),
  text: z.string(),
  textButtons: z.string(),
  textD1: z.string(),
  textD2: z.string(),
  textD3: z.string(),
  textD4: z.string(),
});

const kanriTagSchema = z.object({
  id: z.string().optional(),
  text: z.string(),
  color: z.string().optional(),
  style: z.string().optional(),
});

const customFieldSchema = z.object({
  id: z.string(),
  hidden: z.boolean().optional(),
  name: z.string(),
  kind: z.enum(["text", "number", "checkbox", "date", "select"]),
  options: z.array(z.object({ id: z.string(), text: z.string() })).optional(),
});

const agentMessageSchema = z.object({
  id: z.string(), author: z.enum(["me", "agent"]), text: z.string(), at: z.string(), trelloAuthor: z.string().optional(), trelloAuthorId: z.string().optional(), trelloDelete: z.boolean().optional(),
  request: z.boolean().optional(), inReplyTo: z.string().optional(), failed: z.boolean().optional(),
});

const kanriCardSchema = z.object({
  projectPageId: z.string().optional(),
  trelloDelete: z.boolean().optional(),
  trelloMemberIds: z.array(z.string()).optional(),
  trelloCoverAttachmentId: z.string().optional(),
  trelloCoverRequest: z.string().nullable().optional(),
  trelloDescription: z.object({ markdown: z.string(), html: z.string() }).optional(),
  parentCardId: z.string().optional(),
  appliedLinkedCardRules: z.array(z.string()).optional(),
  blockedBy: z.array(z.string()).optional(),
  assignees: z.array(z.enum(["me", "agent"])).optional(),
  agentAssignedAt: z.string().optional(),
  comments: z.array(agentMessageSchema).optional(),
  columnVisits: z.array(z.object({
    at: z.string().datetime({ offset: true }),
    title: z.string(),
    columnId: z.string().optional(),
  })).optional(),
  activity: z
    .array(
      z.object({
        at: z.string(),
        action: z.string(),
        detail: z.string().optional(),
      })
    )
    .optional(),
  archivedAt: z.string().optional(),
  attachments: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        kind: z.enum(["file", "link"]),
        trelloDelete: z.boolean().optional(),
        trelloFile: z.object({ cardId: z.string(), attachmentId: z.string(), downloadUrl: z.string().url(), connectionId: z.string().optional() }).optional(),
        trelloPreview: z.object({ cardId: z.string(), attachmentId: z.string(), id: z.string(), url: z.string().url(), connectionId: z.string().optional() }).optional(),
        url: z.string().optional(),
      })
    )
    .optional(),
  fieldValues: z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional(),
  reminderMinutes: z.number().int().min(0).nullable().optional(),
  remindedFor: z.string().optional(),
  repeat: z
    .object({
      anchorDay: z.number().int().min(1).max(31).optional(),
      interval: z.enum(["daily", "weekly", "monthly"]),
      nextAt: z.string(),
    })
    .optional(),
  color: z.string().optional(),
  description: z.string().optional(),
  id: z.string().optional(),
  name: z.string(),
  checklists: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
  tasks: z
    .array(
      z.object({
        id: z.string().optional(),
        finished: z.boolean(),
        checklistId: z.string().optional(),
        name: z.string(),
        dueDate: z.union([z.string().date(), z.literal("")]).optional(),
        trelloMemberId: z.string().optional(),
      })
    )
    .optional(),
  dueDate: z.string().optional().nullable(),
  isDueDateCounterRelative: z.boolean().optional(),
  isDueDateCompleted: z.boolean().optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
  startDate: z.string().date().optional(),
  timeEntries: z.array(z.object({
    id: z.string(),
    seconds: z.number().int().positive().safe(),
    loggedAt: z.string().datetime({ offset: true }),
  })).optional(),
  timerStartedAt: z.string().datetime({ offset: true }).optional(),
  timeBlock: z.object({
    startsAt: z.string().datetime({ offset: true }),
    durationMinutes: z.number().int().min(1).max(1440),
  }).optional(),
  tags: z.array(kanriTagSchema).optional().nullable(),
});

const kanriColumnSchema = z.object({
  archivedAt: z.string().optional(),
  cards: z.array(kanriCardSchema),
  celebration: z.enum(["fireworks", "confetti"]).optional(),
  startDateOnArrival: z.boolean().optional(),
  id: z.string(),
  title: z.string(),
});

const kanriBoardBackgroundSchema = z
  .object({
    blur: z.string(),
    brightness: z.string(),
    photoCredit: z.object({ photographer: z.string(), url: z.string().url(), license: z.string().optional() }).optional(),
    src: z.string(),
  })
  .optional()
  .nullable();

export const kanriBoardSchema = z.object({
  trelloMembers: z.array(z.object({ id: z.string(), fullName: z.string(), username: z.string().optional(),
    avatarUrl: z.string().url().nullable().optional() })).optional(),
  trelloViewerId: z.string().optional(),
  trelloBackgroundRequest: z.string().optional(),
  trelloBackground: z.object({ color: z.string().optional(), image: z.string().url().optional() }).optional(),
  mapEnabled: z.boolean().optional(),
  mapRoutes: z.array(boardRouteSchema).optional(),
  mapPlaces: z.array(z.object({
    group: z.string().trim().min(1).max(60).optional(),
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
    lat: z.number().min(-85).max(85),
    lng: z.number().min(-180).max(180),
    cardId: z.string().optional(),
  })).optional(),
  gitHistory: z.object({ repository: z.string().nullable(), openByDefault: z.boolean() }).optional(),
  agentName: z.string().optional(),
  agentConversation: z.array(agentMessageSchema).optional(),
  handledAgentReplies: z.array(z.string()).optional(),
  agentJobResults: z.record(z.object({
    status: z.enum(["done", "failed"]), cardId: z.string().optional(),
    boardId: z.string().optional(), message: z.string(),
  })).optional(),
  workflow: z.object({
    completeChecklist: z.boolean().optional(),
    checklistDestination: z.string().optional(),
    completionDestination: z.string().optional(),
  }).optional(),
  customFields: z.array(customFieldSchema).optional(),
  cardTemplates: z.array(kanriCardSchema).optional(),
  linkedCardRules: z.array(z.object({ id: z.string(), sourceListId: z.string(), destinationListId: z.string(), templateId: z.string(),
    name: z.string().max(160).optional(),
    titleMode: z.enum(["parent-template", "automation", "parent", "parent-automation", "automation-parent"]).optional(),
  })).optional(),
  projectKind: projectKindSchema.optional(),
  projectPages: z.array(projectPageSchema).max(100).optional(),
  milestones: z.array(milestoneSchema).max(100).optional(),
  routine: routineSchema.optional(),
  projectGoal: z.string().max(240).optional(),
  projectNotes: z.string().max(16000).optional(),
  projectNotebook: z.array(projectNoteSchema).optional(),
  cardWorkflowButtons: z.array(z.object({
    id: z.string(), name: z.string().trim().min(1).max(60), listId: z.string().optional(),
    assignee: z.enum(["me", "agent", "both", "none"]).optional(),
    dueInDays: z.number().int().min(0).max(365).optional(),
    agentInstruction: z.string().max(2000).optional(),
  })).max(12).optional(),
  globalTags: z.array(kanriTagSchema).optional().nullable(),
  background: kanriBoardBackgroundSchema,
  columns: z.array(kanriColumnSchema),
  id: z.string(),
  lastEdited: z.string().optional(),
  projectDeadline: z.string().date().optional(),
  title: z.string(),
});

export const kanbanElectronBoardSchema = z.object({
  id: z.string(),
  lists: z.array(kanriColumnSchema),
  title: z.string(),
});

export const kanriJsonSchema = z.object({
  activeTheme: z.string(),
  animationsEnabled: z.boolean().optional().nullable(),
  boardSortingOption: z.string().optional().nullable(),
  boards: z.array(kanriBoardSchema),
  colors: kanriThemeSchema,
  columnZoomLevel: z.number().optional().nullable(),
  lastInstalledVersion: z.string().optional().nullable(),
  savedCustomTheme: kanriThemeSchema.optional().nullable(),
  reverseSorting: z.boolean().optional().nullable(),
  addToTopOfColumnButtonEnabled: z.boolean().optional().nullable(),
  displayColumnCardCountEnabled: z.boolean().optional().nullable(),
  // If enabled, newly created due dates default to relative countdown mode
  defaultRelativeDueDatesEnabled: z.boolean().optional().nullable(),
  pins: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        pinIcon: z.string().optional(),
      })
    )
    .optional()
    .nullable(),
});

export const kanbanElectronJsonSchema = z.object({
  activeTheme: z.string(),
  boards: z.array(kanbanElectronBoardSchema),
  colors: kanriThemeSchema,
  columnZoomLevel: z.string().optional(),
});

export const trelloJsonSchema = z.object({
  cards: z.array(
    z.object({
      labels: z.array(
        z.object({
          id: z.string(),
          idBoard: z.string(),
          name: z.string(),
          color: z.string(),
          uses: z.number(),
        })
      ),
      due: z.string().nullable(),
      closed: z.boolean(),
      desc: z.string(),
      id: z.string(),
      idChecklists: z.array(z.string()),
      idList: z.string(),
      name: z.string(),
    })
  ),
  checklists: z.array(
    z.object({
      checkItems: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          state: z.string(),
        })
      ),
      id: z.string(),
      idBoard: z.string(),
      idCard: z.string(),
    })
  ),
  labels: z.array(
    z.object({
      id: z.string(),
      idBoard: z.string(),
      name: z.string(),
      color: z.string(),
      uses: z.number(),
    })
  ),
  lists: z.array(
    z.object({
      closed: z.boolean(),
      id: z.string(),
      name: z.string(),
    })
  ),
  name: z.string(),
});
