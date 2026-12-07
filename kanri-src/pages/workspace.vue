<template>
  <main class="workspace-search mx-auto max-w-4xl space-y-4 px-3 py-5 sm:px-6">
    <h1 class="text-2xl font-semibold">Search cards</h1>

    <section class="space-y-3 rounded-xl border border-elevation-3 bg-elevation-1 p-3 sm:p-4" aria-label="Search and filters">
      <form class="workspace-form" role="search" @submit.prevent>
        <div class="workspace-query">
          <PhMagnifyingGlass class="size-5 shrink-0 text-dim-1" aria-hidden="true" />
          <input v-model="query" type="search" aria-label="Search all boards" placeholder="Search cards across boards" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <ThemedPicker v-model="status" label="Status filter" :options="statuses" />
          <ThemedPicker v-model="priority" label="Priority filter" :options="priorities" />
          <ThemedPicker v-model="assignee" label="Assignee filter" :options="assigneeOptions" />
          <button v-if="canSave" type="button" class="workspace-control" @click="clearSearch">Clear</button>
          <button type="button" class="workspace-control ml-auto" :disabled="!canSave || alreadySaved" @click="saveSearch">
            <PhBookmarkSimple class="size-4" aria-hidden="true" /> {{ alreadySaved ? 'Saved' : 'Save search' }}
          </button>
        </div>
      </form>
      <div v-if="saved.length" class="flex flex-wrap gap-2 border-t border-elevation-3 pt-3" aria-label="Saved searches">
        <div v-for="item in saved" :key="item.id" class="workspace-saved">
          <button type="button" class="px-2 py-1 text-left" @click="applySearch(item)">{{ item.label }}</button>
          <button type="button" class="shrink-0 px-2 py-1" :aria-label="`Remove saved search ${item.label}`" @click="removeSearch(item.id)">
            <PhX class="size-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>

    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="loading" class="text-sm text-dim-1" role="status">Loading boards…</p>
    <p v-else-if="!canSave" class="text-sm text-dim-1">Enter a search or choose a filter to find cards.</p>
    <section v-else class="space-y-2" aria-label="Search results">
      <h2 class="text-sm font-semibold" role="status">{{ matching.length }} {{ matching.length === 1 ? 'card found' : 'cards found' }}</h2>
      <ul class="divide-y divide-elevation-3">
        <li v-for="row in matching.slice(0, limit)" :key="row.key">
          <NuxtLink :to="{ path: `/kanban/${row.board.id}`, query: row.card.id ? { card: row.card.id } : { list: row.listId, index: row.cardIndex } }"
            class="workspace-result flex flex-wrap items-center justify-between gap-2 rounded-md p-2">
            <span class="min-w-0 break-words">
              <span class="inline-flex flex-wrap items-center gap-2 font-medium">{{ row.card.name }}
                <KanbanAssigneeAvatars :assignees="cardAssignees(row.card)" :agent-name="row.board.agentName || 'ChatGPT'" />
              </span>
              <span class="block text-xs text-dim-1">{{ row.board.title }} / {{ row.list }}</span>
            </span>
            <time v-if="row.date" :datetime="row.date" class="text-sm text-dim-1">{{ row.date }}</time>
          </NuxtLink>
        </li>
      </ul>
      <button v-if="matching.length > limit" type="button" class="workspace-control" @click="limit += pageSize">Show more cards</button>
    </section>
  </main>
</template>

<script setup lang="ts">
import { PhBookmarkSimple, PhMagnifyingGlass, PhX } from "@phosphor-icons/vue";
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
  date?: string;
}

const store = useTauriStore().store;
const boards = shallowRef<Board[]>([]);
const saved = ref<SavedSearch[]>([]);
const route = useRoute();
const loading = ref(true);
const pageSize = 32;
const limit = ref(pageSize);

async function applyRoute() {
  if (route.query.recovery) {
    await navigateTo("/recovery", { replace: true });
    return;
  }
  const item = saved.value.find(({ id }) => id === route.query.search);
  if (item) applySearch(item);
}
watch(() => route.query, applyRoute);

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

watch([query, status, priority, assignee], () => { limit.value = pageSize; });

onMounted(async () => {
  try {
    boards.value = await store.get<Board[]>("boards") ?? [];
    saved.value = await store.get<SavedSearch[]>("workspace:savedSearches") ?? [];
    await applyRoute();
  } catch {
    error.value = "Could not load your boards.";
  } finally {
    loading.value = false;
  }
});

const cards = computed<Row[]>(() => boards.value.flatMap((board) =>
  board.columns.filter((list) => !list.archivedAt).flatMap((list) =>
    list.cards.flatMap((card, index) => {
      if (card.archivedAt || card.name === "---") return [];
      const due = cardDueAt(card);
      return [{
        key: `${board.id}/${list.id}/${card.id ?? index}`,
        board, card, list: list.title, listId: list.id, cardIndex: index,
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

const searchText = new WeakMap<Card, string>();
function textForCard(card: Card) {
  const cached = searchText.get(card);
  if (cached !== undefined) return cached;
  const text = [
    card.name, descriptionText(card.description ?? ""),
    ...(card.tasks ?? []).map((task) => task.name),
    ...(card.tags ?? []).map((tag) => tag.text),
  ].join(" ").toLowerCase();
  searchText.set(card, text);
  return text;
}

const matching = computed(() => {
  if (!canSave.value) return [];
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return cards.value.filter(({ card }) => {
    if (!matchesAssignee(card)) return false;
    if (priority.value !== "all" && card.priority !== priority.value) return false;
    if (status.value === "complete" && !card.isDueDateCompleted) return false;
    if (["open", "overdue"].includes(status.value) && card.isDueDateCompleted) return false;
    if (status.value === "overdue" && !(cardDueAt(card) < now.value.getTime())) return false;
    if (!terms.length) return true;
    const haystack = textForCard(card);
    return terms.every((term) => haystack.includes(term));
  });
});

const alreadySaved = computed(() => saved.value.some((item) =>
  item.query === query.value.trim() && item.status === status.value &&
  item.priority === priority.value && (item.assignee ?? "all") === assignee.value
));

function clearSearch() {
  query.value = "";
  status.value = "all";
  priority.value = "all";
  assignee.value = "all";
}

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
  if (!canSave.value || alreadySaved.value) return;
  const text = query.value.trim();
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

<style scoped>
/* Hallmark · app screen: workspace search · theme: Kanri · v2.0.0 */
/* Search leads with filters and saved searches below it. */
.workspace-form { display: grid; gap: .75rem; }
.workspace-query { display: flex; align-items: center; gap: .5rem; border: 1px solid var(--elevation-3); border-radius: .625rem; padding: 0 .75rem; background: var(--elevation-2); }
.workspace-query input { min-width: 0; width: 100%; min-height: 2.75rem; background: transparent; padding: .5rem .125rem; }
.workspace-query:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
.workspace-query input:focus { outline: none; }
.workspace-control { display: inline-flex; min-height: 2.25rem; align-items: center; gap: .375rem; border-radius: .5rem; padding: .375rem .625rem; background: var(--elevation-2); font-size: .875rem; font-weight: 600; }
.workspace-saved { display: flex; min-width: 0; border-radius: .5rem; background: var(--elevation-2); overflow-wrap: anywhere; font-size: .875rem; }
.workspace-control:hover, .workspace-saved button:hover, .workspace-result:hover { background: var(--elevation-3); }
.workspace-search button:active { background: var(--elevation-1); }
.workspace-control:disabled { background: var(--elevation-1); color: var(--text-dim-1); cursor: not-allowed; }
.workspace-search :is(button, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
