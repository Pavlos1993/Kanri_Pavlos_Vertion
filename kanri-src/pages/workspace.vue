<template>
  <main class="mx-auto max-w-5xl space-y-4 p-6">
    <template v-if="$route.query.recovery">
      <NuxtLink to="/workspace" class="text-sm underline">Back to Today &amp; search</NuxtLink>
      <KanbanBoardRecovery />
    </template>
    <template v-else>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h1 class="text-2xl font-semibold">Today &amp; search</h1>
      <NuxtLink to="/workspace?recovery=1" class="text-dim-1 text-sm underline">Board recovery</NuxtLink>
    </div>
    <div class="kanri-view-switch inline-flex p-0.5" role="group" aria-label="Workspace view">
      <button type="button" :aria-pressed="!searchMode" @click="searchMode = false" class="inline-flex items-center gap-1.5"><PhCalendarCheck class="size-4" aria-hidden="true" /> Today</button>
      <button type="button" :aria-pressed="searchMode" @click="searchMode = true" class="inline-flex items-center gap-1.5"><PhMagnifyingGlass class="size-4" aria-hidden="true" /> Search</button>
    </div>
    <KanbanQuickCapture v-if="!searchMode" ref="capture" :boards="boards" @refresh="boards = $event" />
    <div class="flex flex-wrap items-center gap-2 text-sm">
      <span>Assignee</span>
      <ThemedPicker v-model="assignee" label="Assignee filter" :options="assigneeOptions" />
    </div>
    <section v-if="searchMode" class="kanri-desktop-panel bg-elevation-1 space-y-3 p-4">
      <form class="flex flex-wrap gap-2" @submit.prevent="saveSearch">
        <input v-model="query" aria-label="Search all boards" placeholder="Search cards, descriptions, or checklist items" class="bg-elevation-2 min-w-48 flex-1 rounded-md p-2" />
        <ThemedPicker v-model="status" label="Status filter" :options="statuses" />
        <ThemedPicker v-model="priority" label="Priority filter" :options="priorities" />
        <button type="submit" class="bg-elevation-3 inline-flex items-center gap-1.5 rounded-md px-2" :disabled="!canSave"><PhBookmarkSimple class="size-4" aria-hidden="true" /> Save search</button>
      </form>
      <div v-if="saved.length" class="flex flex-wrap gap-2">
        <div v-for="item in saved" :key="item.id" class="bg-elevation-2 flex rounded-md text-sm">
          <button type="button" class="inline-flex items-center gap-1.5 px-2 py-1" @click="applySearch(item)"><PhBookmarkSimple class="size-4" aria-hidden="true" /> {{ item.label }}</button>
          <button type="button" class="px-2" :aria-label="`Remove saved search ${item.label}`" @click="removeSearch(item.id)">×</button>
        </div>
      </div>
    </section>
    <p v-if="error" role="alert">{{ error }}</p>
    <section v-for="group in groups" :key="group.title" class="kanri-desktop-panel bg-elevation-1 p-4">
      <h2 class="mb-2 font-semibold">{{ group.title }}</h2>
      <p v-if="!group.rows.length" class="text-dim-1 text-sm">{{ searchMode ? "No matching cards." : "Nothing due here." }}</p>
      <ul v-else>
        <li v-for="row in group.rows" :key="row.key" class="border-t border-elevation-3">
          <NuxtLink :to="{ path: `/kanban/${row.board.id}`, query: row.card.id ? { card: row.card.id } : { list: row.listId, index: row.cardIndex } }" class="bg-elevation-2-hover flex flex-wrap items-center justify-between gap-2 rounded px-2 py-2">
            <span>
              <span class="inline-flex items-center gap-2 font-medium">{{ row.title }} <KanbanAssigneeAvatars :assignees="cardAssignees(row.card)" :agent-name="row.board.agentName || 'ChatGPT'" /></span>
              <span class="text-dim-1 block text-xs">{{ row.board.title }} · {{ row.list }}<template v-if="row.title !== row.card.name"> · {{ row.card.name }}</template></span>
            </span>
            <time v-if="row.date" :datetime="row.date" class="text-dim-1 text-sm">{{ row.date }}</time>
          </NuxtLink>
        </li>
      </ul>
    </section>
    </template>
  </main>
</template>

<script setup lang="ts">
import KanbanBoardRecovery from "@/components/kanban/BoardRecovery.vue";
import { PhBookmarkSimple, PhCalendarCheck, PhMagnifyingGlass } from "@phosphor-icons/vue";
import type { Board, Card } from "@/types/kanban-types";
import { useTauriStore } from "@/stores/tauriStore";
import { localDateKey } from "@/utils/cardFeatures";
import { cardAssignees } from "@/utils/cardAssignees";
import { cardDueAt } from "@/utils/boardCards";
import { generateUniqueID } from "@/utils/idGenerator";

interface SavedSearch {
  id: string;
  query: string;
  status: string;
  priority: string;
  assignee?: string;
  label: string;
}
interface Row {
  key: string;
  board: Board;
  card: Card;
  list: string;
  listId: string;
  cardIndex: number;
  title: string;
  date?: string;
}

const store = useTauriStore().store;
const boards = ref<Board[]>([]);
const saved = ref<SavedSearch[]>([]);
const route = useRoute();
const capture = ref<{ focusTitle: () => void }>();
async function applyRoute() {
  if (route.query.recovery) return;
  const item = saved.value.find(({ id }) => id === route.query.search);
  searchMode.value = Boolean(item);
  if (item) applySearch(item);
  if (route.query.capture) {
    await nextTick();
    capture.value?.focusTitle();
  }
}
watch(() => route.query, applyRoute);

const searchMode = ref(false);
const query = ref("");
const status = ref("all");
const priority = ref("all");
const assignee = ref("all");
const assigneeOptions = [
  { value: "all", label: "Anyone" }, { value: "me", label: "Me" },
  { value: "agent", label: "AI agent" }, { value: "none", label: "Unassigned" },
];
function matchesAssignee(card: Card) {
  const values = cardAssignees(card);
  return assignee.value === "all" || (assignee.value === "none"
    ? values.length === 0 : values.some((value) => value === assignee.value));
}
const error = ref("");
const now = useNow({ interval: 60_000 });
const today = computed(() => localDateKey(now.value));
const soon = computed(() => {
  const end = new Date(now.value);
  end.setDate(end.getDate() + 7);
  return localDateKey(end);
});
const statuses = [
  { value: "all", label: "All statuses" },
  { value: "open", label: "Open" },
  { value: "overdue", label: "Overdue" },
  { value: "complete", label: "Complete" },
];
const priorities = [
  { value: "all", label: "Any priority" },
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];
const canSave = computed(() => Boolean(query.value.trim()) || status.value !== "all" || priority.value !== "all" || assignee.value !== "all");

onMounted(async () => {
  try {
    boards.value = await store.get<Board[]>("boards") ?? [];
    saved.value = await store.get<SavedSearch[]>("workspace:savedSearches") ?? [];
    await applyRoute();
  } catch {
    error.value = "Could not load your boards.";
  }
});

const cards = computed<Row[]>(() => boards.value.flatMap((board) =>
  board.columns.filter((list) => !list.archivedAt).flatMap((list) =>
    list.cards.flatMap((card, index) => {
      if (card.archivedAt || card.name === "---") return [];
      const due = cardDueAt(card);
      return [{
        key: `${board.id}/${list.id}/${card.id ?? index}`,
        board, card, list: list.title, listId: list.id, cardIndex: index, title: card.name,
        date: Number.isFinite(due) ? localDateKey(new Date(due)) : undefined,
      }];
    })
  )
));

function descriptionText(html: string) {
  // A template's contents stay inert, including images and other embedded media.
  const template = document.createElement("template");
  template.innerHTML = html.replace(/<\/(?:p|div|li|h[1-6])>/gi, "$& ");
  return template.content.textContent ?? "";
}

const matching = computed(() => {
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return cards.value.filter(({ card }) => {
    if (!matchesAssignee(card)) return false;
    if (priority.value !== "all" && card.priority !== priority.value) return false;
    if (status.value === "complete" && !card.isDueDateCompleted) return false;
    if (["open", "overdue"].includes(status.value) && card.isDueDateCompleted) return false;
    if (status.value === "overdue" && !(cardDueAt(card) < now.value.getTime())) return false;
    if (!terms.length) return true;
    const haystack = [
      card.name, descriptionText(card.description ?? ""),
      ...(card.tasks ?? []).map((task) => task.name),
      ...(card.tags ?? []).map((tag) => tag.text),
    ].join(" ").toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const dueRows = computed(() => cards.value.filter(({ card }) => matchesAssignee(card)).flatMap((row) => [
  ...(row.date && !row.card.isDueDateCompleted ? [row] : []),
  ...(row.card.tasks ?? []).flatMap((task, index) => !task.finished && task.dueDate
    ? [{ ...row, key: `${row.key}/task/${task.id ?? index}`, title: task.name, date: task.dueDate }]
    : []),
]).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "")));

const groups = computed(() => searchMode.value
  ? [{ title: "Search results", rows: matching.value }]
  : [
    { title: "Overdue", rows: dueRows.value.filter((row) => row.date! < today.value) },
    { title: "Due today", rows: dueRows.value.filter((row) => row.date === today.value) },
    { title: "Next seven days", rows: dueRows.value.filter((row) => row.date! > today.value && row.date! <= soon.value) },
  ]
);

async function persistSearches() {
  error.value = "";
  try {
    await store.set("workspace:savedSearches", saved.value);
    await store.save();
  } catch {
    error.value = "Could not save your searches.";
  }
}

function saveSearch() {
  if (!canSave.value) return;
  const text = query.value.trim();
  if (saved.value.some((item) => item.query === text && item.status === status.value && item.priority === priority.value && (item.assignee ?? "all") === assignee.value)) return;
  const label = [
    text,
    status.value !== "all" ? statuses.find((item) => item.value === status.value)?.label : "",
    priority.value !== "all" ? priorities.find((item) => item.value === priority.value)?.label : "",
    assignee.value !== "all" ? assigneeOptions.find((item) => item.value === assignee.value)?.label : "",
  ].filter(Boolean).join(" · ");
  saved.value = [...saved.value, { id: generateUniqueID(), query: text, status: status.value, priority: priority.value, assignee: assignee.value, label }];
  void persistSearches();
}

function applySearch(item: SavedSearch) {
  query.value = item.query;
  status.value = item.status;
  priority.value = item.priority;
  assignee.value = item.assignee ?? "all";
}

function removeSearch(id: string) {
  saved.value = saved.value.filter((item) => item.id !== id);
  void persistSearches();
}
</script>
