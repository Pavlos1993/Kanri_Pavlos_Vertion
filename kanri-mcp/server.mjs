import { link, mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const storePath = process.env.KANRI_STORE_PATH || join(
  process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"),
  "tech.trobonox.kanri",
  ".kanri.dat"
);

async function readStore() {
  for (let attempt = 0; ; attempt++) {
    try {
      const store = JSON.parse(await readFile(storePath, "utf8"));
      if (store.boards === undefined || Array.isArray(store.boards)) return store;
      throw new Error("Kanri's saved board data has an unexpected format.");
    } catch (error) {
      if (error.code === "ENOENT") return {};
      if (!(error instanceof SyntaxError) || attempt >= 2) throw error;
      await delay(50);
    }
  }
}

const server = new McpServer({ name: "kanri-local", version: "1.0.0" });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const page = {
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).default(0),
};

function result(value) {
  return { content: [{ type: "text", text: JSON.stringify(value) }] };
}

function paginate(items, { limit, offset }) {
  const end = offset + limit;
  return { items: items.slice(offset, end), nextOffset: end < items.length ? end : null };
}

function tool(name, description, inputSchema, handler, annotations = readOnly) {
  server.registerTool(name, { description, inputSchema, annotations }, async (args) => {
    try {
      const store = await readStore();
      return result(await handler(store.boards ?? [], args, store));
    } catch (error) {
      return { ...result({ error: error.message }), isError: true };
    }
  });
}

function cardsFor(board, includeArchived = false) {
  return (board.columns ?? [])
    .filter((column) => includeArchived || !column.archivedAt)
    .flatMap((column) =>
    (column.cards ?? [])
      .filter((card) => card.name !== "---" && (includeArchived || !card.archivedAt))
      .map((card) => ({ column, card }))
  );
}

function cardSummary(board, column, card) {
  return {
    boardId: board.id,
    boardTitle: board.title,
    columnId: column.id,
    columnTitle: column.title,
    id: card.id,
    title: card.name,
    completed: card.isDueDateCompleted ?? false,
    archived: Boolean(column.archivedAt || card.archivedAt),
    dueDate: card.dueDate ?? null,
    startDate: card.startDate ?? null,
    priority: card.priority ?? null,
    assignees: card.assignees ?? ["me"],
    agentName: board.agentName ?? "ChatGPT",
    labels: (card.tags ?? []).map((tag) => tag.text),
    checklist: {
      completed: (card.tasks ?? []).filter((task) => task.finished).length,
      total: card.tasks?.length ?? 0,
    },
  };
}

tool("list_boards", "List saved Kanri boards and their columns. Use the board IDs for other tools.", page,
  (boards, args) => paginate(boards.map((board) => ({
    id: board.id,
    title: board.title,
    columns: (board.columns ?? []).map((column) => ({ id: column.id, title: column.title, archived: Boolean(column.archivedAt) })),
  })), args));

tool("search_cards", "Search saved Kanri cards by title, description, labels, or checklist text. Omit the query to list cards.", {
  ...page,
  boardId: z.string().min(1).optional(),
  query: z.string().max(250).optional(),
  completed: z.boolean().optional(),
  includeArchived: z.boolean().default(false),
}, (boards, args) => {
  const query = args.query?.trim().toLocaleLowerCase();
  const matches = [];
  for (const board of boards) {
    if (args.boardId && args.boardId !== board.id) continue;
    for (const { column, card } of cardsFor(board, args.includeArchived)) {
      if (args.completed !== undefined && args.completed !== Boolean(card.isDueDateCompleted)) continue;
      const text = [
        card.name,
        card.description,
        ...(card.tags ?? []).map((tag) => tag.text),
        ...(card.tasks ?? []).map((task) => task.name),
      ].join(" ").toLocaleLowerCase();
      if (!query || text.includes(query)) matches.push(cardSummary(board, column, card));
    }
  }
  return paginate(matches, args);
});

tool("get_card", "Read a saved Kanri card, including its description, checklist items and deadlines.", {
  boardId: z.string().min(1),
  cardId: z.string().min(1),
}, (boards, { boardId, cardId }) => {
  const board = boards.find(({ id }) => id === boardId);
  const match = board && cardsFor(board, true).find(({ card }) => card.id === cardId);
  if (!match) throw new Error("Card not found on that board.");
  const { column, card } = match;
  return {
    ...cardSummary(board, column, card),
    descriptionHtml: card.description ?? "",
    attachments: (card.attachments ?? []).map(({ kind, name, url }) => ({ kind, name, url })),
    customFields: (board.customFields ?? []).filter(({ hidden }) => !hidden).map(({ id, name, kind }) => ({
      name, kind, value: card.fieldValues && Object.hasOwn(card.fieldValues, id) ? card.fieldValues[id] : null,
    })),
    reminderMinutes: card.reminderMinutes ?? null,
    repeat: card.repeat ?? null,
    activity: card.activity ?? [],
    comments: card.comments ?? [],
    tasks: (card.tasks ?? []).map((task) => ({
      id: task.id, title: task.name, completed: task.finished, dueDate: task.dueDate ?? null,
    })),
  };
});

tool("agent_inbox", "List cards currently assigned to the local AI agent, with assignment and due-reminder events, blockers, and readiness. Open the card to read instructions.", {
  ...page,
  boardId: z.string().min(1).optional(),
  includeCompleted: z.boolean().default(false),
  readyOnly: z.boolean().default(false),
}, (boards, args, store) => {
  const now = Date.now();
  const items = [];
  for (const board of boards) {
    if (args.boardId && board.id !== args.boardId) continue;
    const fallback = store[`notifications:${board.id}`]?.defaultReminder;
    const entries = cardsFor(board);
    const index = new Map(entries.filter(({ card }) => card.id).map(({ card }) => [card.id, card]));
    for (const { column, card } of entries) {
      if (!card.assignees?.includes("agent") || (!args.includeCompleted && card.isDueDateCompleted)) continue;
      const blockers = (card.blockedBy ?? []).flatMap((id) => {
        const prerequisite = index.get(id);
        return prerequisite && !prerequisite.isDueDateCompleted ? [{ id, title: prerequisite.name }] : [];
      });
      const ready = !card.isDueDateCompleted && !blockers.length;
      if (args.readyOnly && !ready) continue;
      const events = [{ kind: "assignment", at: card.agentAssignedAt ?? null }];
      const latestNote = (card.comments ?? []).filter(({ author }) => author === "me").at(-1);
      const latestReply = (card.comments ?? []).filter(({ author }) => author === "agent").at(-1);
      if (latestNote?.at && (!latestReply?.at || latestNote.at > latestReply.at)) {
        events.push({ kind: "comment", at: latestNote.at });
      }
      const due = card.dueDate ? Date.parse(card.dueDate) : NaN;
      const minutes = card.reminderMinutes === undefined && fallback && fallback !== "off"
        ? Number(fallback) : card.reminderMinutes;
      if (!card.isDueDateCompleted && Number.isFinite(due) && Number.isFinite(minutes) && now >= due - minutes * 60_000) {
        events.push({ kind: "deadline", at: new Date(due - minutes * 60_000).toISOString(), dueAt: new Date(due).toISOString() });
      }
      items.push({ ...cardSummary(board, column, card), ready, blockers, events });
    }
  }
  items.sort((a, b) => String(b.events[0].at ?? "").localeCompare(String(a.events[0].at ?? "")));
  return paginate(items, args);
});

tool("post_agent_comment", "Leave a local reply on a card currently assigned to the AI agent. The open Kanri board imports the reply into Comments.", {
  boardId: z.string().min(1).max(120),
  cardId: z.string().min(1).max(120),
  text: z.string().trim().min(1).max(8000),
}, async (boards, { boardId, cardId, text }) => {
  const board = boards.find((entry) => entry.id === boardId);
  const match = board && cardsFor(board).find(({ card }) => card.id === cardId);
  if (!match?.card.assignees?.includes("agent")) {
    throw new Error("The card does not exist or is not assigned to the AI agent.");
  }
  const id = randomUUID();
  const at = new Date().toISOString();
  const directory = join(dirname(storePath), "agent-replies", Buffer.from(boardId, "utf8").toString("hex"));
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temp = join(directory, `${id}.tmp`);
  await writeFile(temp, JSON.stringify({ id, cardId, text, at }), { flag: "wx", mode: 0o600 });
  await rename(temp, join(directory, `${id}.json`));
  return { id, boardId, cardId, at };
}, { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false });

const cardJobAnnotations = {
  readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false,
};
const jobBoardId = z.string().min(1).max(120);

function jobDirectory(boardId) {
  return join(dirname(storePath), "agent-card-jobs", Buffer.from(boardId, "utf8").toString("hex"));
}

async function queueCardJob(board, requestId, action) {
  const id = requestId ?? randomUUID();
  const directory = jobDirectory(board.id);
  const target = join(directory, `${id}.json`);
  const temporary = join(directory, `${randomUUID()}.tmp`);
  const job = { id, ...action };
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(temporary, JSON.stringify(job), { flag: "wx", mode: 0o600 });
  try {
    await link(temporary, target);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    if (JSON.stringify(JSON.parse(await readFile(target, "utf8"))) !== JSON.stringify(job)) {
      throw new Error("This request ID is already in use for a different action.");
    }
  } finally {
    await unlink(temporary);
  }
  return { jobId: id, boardId: board.id, ...(board.agentJobResults?.[id] ?? { status: "queued" }) };
}

tool("create_card", "Queue a new card in a Kanri list. The board applies it when open. Use get_card_job to confirm it was created.", {
  boardId: jobBoardId,
  columnId: jobBoardId,
  title: z.string().trim().min(1).max(500).refine((value) => value !== "---"),
  requestId: z.string().uuid().optional(),
}, (boards, { boardId, columnId, title, requestId }) => {
  const board = boards.find((entry) => entry.id === boardId);
  if (!board?.columns.some((entry) => entry.id === columnId && !entry.archivedAt)) {
    throw new Error("The destination list is unavailable.");
  }
  return queueCardJob(board, requestId, { type: "create", columnId, title });
}, cardJobAnnotations);

tool("move_card", "Queue a move for a card assigned to the AI agent. The source board applies it when open. Use get_card_job to confirm the move.", {
  boardId: jobBoardId,
  cardId: jobBoardId,
  columnId: jobBoardId,
  destinationBoardId: jobBoardId.optional(),
  requestId: z.string().uuid().optional(),
}, (boards, { boardId, cardId, columnId, destinationBoardId, requestId }) => {
  const board = boards.find((entry) => entry.id === boardId);
  const destination = boards.find((entry) => entry.id === (destinationBoardId ?? boardId));
  if (!board || !cardsFor(board).some(({ card }) => card.id === cardId && card.assignees?.includes("agent"))) {
    throw new Error("The card is unavailable or not assigned to the AI agent.");
  }
  if (!destination?.columns.some((entry) => entry.id === columnId && !entry.archivedAt)) {
    throw new Error("The destination list is unavailable.");
  }
  return queueCardJob(board, requestId, { type: "move", cardId, columnId, destinationBoardId: destination.id });
}, cardJobAnnotations);

tool("get_card_job", "Check whether a queued create or move request is queued, done, or failed.", {
  boardId: jobBoardId,
  jobId: z.string().uuid(),
}, async (boards, { boardId, jobId }) => {
  const board = boards.find((entry) => entry.id === boardId);
  if (!board) throw new Error("Board not found.");
  const result = board.agentJobResults?.[jobId];
  if (result) return { jobId, ...result };
  try {
    await readFile(join(jobDirectory(boardId), `${jobId}.json`));
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("Card job not found.");
    throw error;
  }
  return { jobId, status: "queued" };
});

await server.connect(new StdioServerTransport());
