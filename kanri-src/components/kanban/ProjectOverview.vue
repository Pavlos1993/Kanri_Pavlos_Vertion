<template>
  <section class="kanri-desktop-panel bg-elevation-1 space-y-4 p-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-xl font-semibold">Project overview</h2>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="bg-elevation-2 rounded-md px-3 py-1 text-sm" @click="emit('navigate', 'agentQueue')">Agent work queue</button>
        <button type="button" class="bg-elevation-2 rounded-md px-3 py-1 text-sm" @click="emit('navigate', 'notes')">Project notes</button>
      </div>
    </div>
    <div class="grid gap-3 md:grid-cols-3">
      <section v-for="group in groups" :key="group.label" class="bg-elevation-2 min-w-0 rounded-lg p-3">
        <h3 class="font-semibold">{{ group.label }} <span class="text-dim-1">{{ group.items.length }}</span></h3>
        <p v-if="!group.items.length" class="text-dim-1 mt-2 text-sm">{{ group.empty }}</p>
        <ul v-else class="mt-2 grid max-h-60 gap-2 overflow-auto text-sm">
          <li v-for="entry in group.items" :key="entry.id">
            <button type="button" class="break-words text-left hover:underline" @click="emit('openCard', entry.id)">
              {{ entry.card.name }} <span class="text-dim-1">· {{ entry.column.title }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
    <div v-if="stop || repository" class="grid gap-3 md:grid-cols-2">
      <section v-if="stop" class="bg-elevation-2 rounded-lg p-3">
        <h3 class="font-semibold">Next planned stop</h3>
        <button type="button" class="mt-1 text-left text-sm hover:underline" @click="emit('navigate', 'map')">{{ stop.name }} · {{ stop.visitDate }}</button>
      </section>
      <section v-if="repository" class="bg-elevation-2 rounded-lg p-3">
        <h3 class="font-semibold">Latest commit</h3>
        <button type="button" class="mt-1 break-words text-left text-sm hover:underline" @click="emit('navigate', 'git')">
          {{ commit || "Open Git history" }}
        </button>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
import { cardDueAt } from "@/utils/boardCards";
import { localDateKey } from "@/utils/cardFeatures";
import type { BoardRoute, BoardRouteStop } from "@/types/kanban-types";
import type { CardEntry } from "@/utils/cardRelationships";

const props = defineProps<{ entries: CardEntry[]; blocked: ReadonlySet<string>; now: Date; routes: BoardRoute[]; repository?: string | null }>();
const emit = defineEmits<{ openCard: [id: string]; navigate: [view: "agentQueue" | "notes" | "map" | "git"] }>();
const open = computed(() => props.entries.filter(({ card }) => !card.isDueDateCompleted));
const groups = computed(() => {
  const end = new Date(props.now);
  end.setDate(end.getDate() + 7);
  const due = open.value.filter(({ card }) => cardDueAt(card) <= end.getTime())
    .sort((a, b) => cardDueAt(a.card) - cardDueAt(b.card));
  return [
    { label: "Due in the next 7 days or overdue", items: due, empty: "No deadlines coming up." },
    { label: "Blocked", items: open.value.filter(({ id }) => props.blocked.has(id)), empty: "No blocked cards." },
    { label: "Ready to work", items: open.value.filter(({ id }) => !props.blocked.has(id)), empty: "No ready cards." },
  ];
});
const stop = computed(() => {
  const today = localDateKey(props.now);
  const dated = props.routes.flatMap(({ stops }) => stops).filter((entry): entry is BoardRouteStop & { visitDate: string } =>
    Boolean(entry.visitDate && entry.visitDate >= today));
  return dated.sort((a, b) => a.visitDate.localeCompare(b.visitDate))[0];
});
const commit = ref("");
watch(() => props.repository, async (repository, _, onCleanup) => {
  let current = true;
  onCleanup(() => { current = false; });
  commit.value = "";
  if (!repository) return;
  try {
    const rows = await invoke<Array<{ commit: { subject: string } | null }>>("read_git_history", { repository, limit: 1 });
    if (current) commit.value = rows.find((row) => row.commit)?.commit?.subject ?? "";
  } catch { /* Git history shows repository errors. */ }
}, { immediate: true });
</script>
