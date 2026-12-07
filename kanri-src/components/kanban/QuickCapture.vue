<template>
  <section class="kanri-desktop-panel bg-elevation-1 space-y-3 p-4">
    <h2 class="flex items-center gap-2 font-semibold"><PhTray class="size-5" aria-hidden="true" /> Quick Capture</h2>
    <form class="flex flex-wrap gap-2" @submit.prevent="capture">
      <input ref="titleInput" v-model.trim="draft" maxlength="500" aria-label="Quick capture title" placeholder="Capture a task for later…" class="bg-elevation-2 min-w-48 flex-1 rounded-md p-2" />
      <button type="submit" class="bg-accent text-buttons rounded-md px-2 py-1 disabled:opacity-50" :disabled="!draft || busy">Add to inbox</button>
    </form>
    <p v-if="error" role="alert" class="text-sm">{{ error }}</p>
    <ul class="space-y-2">
      <li v-for="item in items" :key="item.id" class="border-t border-elevation-3 pt-2">
        <p class="mb-1">{{ item.name }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <ThemedPicker :options="destinations" :model-value="targets[item.id] ?? ''" :label="`Destination for ${item.name}`" placeholder="Choose a board and list" :disabled="busy || !destinations.length" @update:model-value="targets[item.id] = $event" />
          <button type="button" class="bg-elevation-2 rounded-md p-1.5 text-sm disabled:opacity-50" :disabled="busy || !targets[item.id]" @click="file(item)">Move to list</button>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { PhTray } from "@phosphor-icons/vue";
import { useTauriStore } from "@/stores/tauriStore";
import type { Board } from "@/types/kanban-types";
import { generateUniqueID } from "@/utils/idGenerator";
import { localDateKey, recordCardActivity } from "@/utils/cardFeatures";

type Capture = { id: string; name: string };
const titleInput = ref<HTMLInputElement>();
defineExpose({ focusTitle: () => titleInput.value?.focus() });
const props = defineProps<{ boards: Board[] }>();
const emit = defineEmits<{ refresh: [boards: Board[]] }>();
const store = useTauriStore().store;
const items = ref<Capture[]>([]);
const targets = reactive<Record<string, string>>({});
const draft = ref("");
const busy = ref(true);
const error = ref("");
const key = "workspace:quickCapture";
const destinations = computed(() => props.boards.flatMap((board) => board.columns
  .filter((column) => !column.archivedAt)
  .map((column) => ({ value: JSON.stringify([board.id, column.id]), label: `${board.title} · ${column.title}` }))
));

onMounted(async () => {
  try {
    items.value = await store.get<Capture[]>(key) ?? [];
  } catch {
    error.value = "Could not load the capture inbox.";
  } finally {
    busy.value = false;
  }
});

async function capture() {
  if (!draft.value || busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const next = [...items.value, { id: generateUniqueID(), name: draft.value }];
    await store.set(key, next);
    await store.save();
    items.value = next;
    draft.value = "";
  } catch {
    error.value = "Could not save this capture.";
  } finally {
    busy.value = false;
  }
}

async function file(item: Capture) {
  const target = targets[item.id];
  if (!target || busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const [boardId, columnId] = JSON.parse(target) as [string, string];
    const boards = await store.get<Board[]>("boards") ?? [];
    const board = boards.find((entry) => entry.id === boardId);
    const column = board?.columns.find((entry) => entry.id === columnId && !entry.archivedAt);
    if (!board || !column) throw new Error("That list is no longer available.");
    if (!boards.some((entry) => entry.columns.some((list) => list.cards.some((card) => card.id === item.id)))) {
      const card = { ...item, startDate: column.startDateOnArrival ? localDateKey(new Date()) : undefined };
      recordCardActivity(card, "created", "Moved from Quick Capture");
      column.cards.unshift(card);
      board.lastEdited = new Date();
      await store.set("boards", boards);
    }
    const next = items.value.filter((entry) => entry.id !== item.id);
    await store.set(key, next);
    await store.save();
    items.value = next;
    delete targets[item.id];
    emit("refresh", boards);
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : "Could not move this capture.";
  } finally {
    busy.value = false;
  }
}
</script>
