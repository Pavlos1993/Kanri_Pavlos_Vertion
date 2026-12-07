<template>
  <dialog ref="dialog" class="command-palette" data-command-palette aria-label="Command palette" @close="restoreFocus" @click.self="close">
    <div class="command-surface">
      <div class="command-search">
        <PhMagnifyingGlass class="size-5 shrink-0" aria-hidden="true" />
        <input ref="input" v-model="query" type="search" autocomplete="off" placeholder="Find a board, card, or action…" aria-label="Find a board, card, or action"
          role="combobox" aria-controls="command-results" :aria-expanded="true" :aria-activedescendant="results[selected] ? `command-option-${selected}` : undefined"
          @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)" @keydown.enter.prevent="choose(results[selected])" />
        <button type="button" class="command-key" aria-label="Close command palette" @click="close">Esc</button>
      </div>
      <p v-if="status" role="status" class="px-4 py-3 text-sm text-dim-1">{{ status }}</p>
      <p v-else-if="!results.length" role="status" class="px-4 py-3 text-sm text-dim-1">No matches. Try a board or card name.</p>
      <ul id="command-results" role="listbox" aria-label="Commands" class="command-results">
        <li v-for="(item, index) in results" :id="`command-option-${index}`" :key="item.id" role="option" :aria-selected="selected === index"
          class="command-option" @mousedown.prevent @click="choose(item)" @mousemove="selected = index">
          <component :is="icons[item.kind]" class="size-5 shrink-0 text-dim-1" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate font-medium">{{ item.title }}</span>
          <span class="max-w-[42%] truncate text-xs text-dim-1">{{ item.detail || item.kind }}</span>
        </li>
      </ul>
      <div class="command-footer"><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span></div>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { PhBookmarkSimple, PhCalendarCheck, PhClockCounterClockwise, PhKanban, PhMagnifyingGlass, PhNoteBlank, PhPlus } from "@phosphor-icons/vue";
import type { RouteLocationRaw } from "vue-router";
import type { Board } from "@/types/kanban-types";

const icons = { Board: PhKanban, Card: PhNoteBlank, "Saved search": PhBookmarkSimple, Capture: PhPlus, View: PhCalendarCheck, Recovery: PhClockCounterClockwise };
interface Command { id: string; kind: keyof typeof icons; title: string; detail?: string; to: RouteLocationRaw }
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLInputElement>();
const query = ref("");
const selected = ref(0);
const commands = shallowRef<Command[]>([]);
const recent = ref<string[]>([]);
const status = ref("");
const route = useRoute();
const router = useRouter();
let previousFocus: HTMLElement | null = null;
let loaded = 0;
let launchCount = 0;
const results = computed(() => {
  const tokens = query.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) {
    const byId = new Map(commands.value.map((item) => [item.id, item]));
    const pinned = recent.value.flatMap((id) => byId.get(id) ?? []);
    const seen = new Set(pinned.map((item) => item.id));
    return [...pinned, ...commands.value.filter((item) => item.kind !== "Card" && !seen.has(item.id))].slice(0, 12);
  }
  return commands.value.filter((item) => {
    const text = `${item.title} ${item.detail ?? ""} ${item.kind}`.toLocaleLowerCase();
    return tokens.every((token) => text.includes(token));
  }).sort((a, b) => Number(b.title.toLocaleLowerCase().startsWith(tokens[0])) - Number(a.title.toLocaleLowerCase().startsWith(tokens[0]))).slice(0, 40);
});
watch(query, () => { selected.value = 0; });

async function open() {
  if (!dialog.value || dialog.value.open) return;
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  dialog.value.showModal();
  query.value = "";
  selected.value = 0;
  commands.value = [];
  status.value = "Loading boards…";
  input.value?.focus();
  const version = ++loaded;
  try {
    const store = useTauriStore().store;
    const [boards, searches, recentIds] = await Promise.all([
      store.get("boards") as Promise<Board[] | undefined>,
      store.get("workspace:savedSearches") as Promise<Array<{ id: string; label: string }> | undefined>,
      store.get("commandPalette:recent") as Promise<string[] | undefined>,
    ]);
    if (version !== loaded) return;
    recent.value = recentIds ?? [];
    const items: Command[] = [
      { id: "capture", kind: "Capture", title: "Quick Capture", to: { path: "/workspace", query: { capture: "1" } } },
      { id: "today", kind: "View", title: "Today & search", to: "/workspace" },
      { id: "recovery", kind: "Recovery", title: "Board recovery", to: { path: "/workspace", query: { recovery: "1" } } },
    ];
    const current = boards?.find((board) => board.id === route.params.id);
    if (current) {
      const views = [["board", "Board"], ["calendar", "Calendar"], ["table", "Table"], ["ready", "Ready to work"], ...(current.mapEnabled ? [["map", "Map"]] : [])];
      for (const [view, title] of views) items.push({ id: `view:${current.id}:${view}`, kind: "View", title, detail: current.title, to: { path: route.path, query: { view } } });
    }
    for (const search of searches ?? []) items.push({ id: `search:${search.id}`, kind: "Saved search", title: search.label, to: { path: "/workspace", query: { search: search.id } } });
    for (const board of boards ?? []) {
      const path = `/kanban/${board.id}`;
      items.push({ id: `board:${board.id}`, kind: "Board", title: board.title, to: path });
      for (const column of board.columns) {
        if (column.archivedAt) continue;
        column.cards.forEach((card, index) => {
          if (card.archivedAt || card.name === "---") return;
          items.push({ id: `card:${board.id}:${card.id ?? `${column.id}:${index}`}`, kind: "Card", title: card.name, detail: `${board.title} / ${column.title}`, to: { path, query: card.id ? { card: card.id } : { list: column.id, index } } });
        });
      }
    }
    commands.value = items;
    status.value = "";
  } catch {
    if (version === loaded) status.value = "Could not load boards and saved searches.";
  }
}
function close() { dialog.value?.close(); }
function restoreFocus() {
  loaded++;
  previousFocus?.focus();
}
function move(direction: number) {
  if (!results.value.length) return;
  selected.value = (selected.value + direction + results.value.length) % results.value.length;
  document.getElementById(`command-option-${selected.value}`)?.scrollIntoView({ block: "nearest" });
}
function choose(item?: Command) {
  if (!item) return;
  recent.value = [item.id, ...recent.value.filter((id) => id !== item.id)].slice(0, 6);
  void useTauriStore().store.set("commandPalette:recent", recent.value).catch(console.warn);
  close();
  const target = router.resolve(item.to);
  void router.push({ path: target.path, query: { ...target.query, palette: String(++launchCount) } });
}
useEventListener("keydown", (event: KeyboardEvent) => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k" || event.repeat) return;
  event.preventDefault();
  event.stopPropagation();
  if (dialog.value?.open) close();
  else void open();
}, { capture: true });
defineExpose({ open });
</script>

<style scoped>
/* Hallmark · component: command palette · theme: Kanri · v2.0.0 */
/* The search field leads directly to keyboard-selectable results. */
.command-palette {
  width: min(38rem, calc(100% - 2rem));
  max-height: min(70dvh, 37rem);
  margin: min(15dvh, 8rem) auto 0;
  padding: 0;
  border: 1px solid var(--elevation-3);
  border-radius: 1rem;
  color: var(--text);
  background: var(--elevation-1);
  overflow: clip;
}
.command-palette::backdrop { background: color-mix(in srgb, var(--bg-primary) 65%, transparent); }
.command-surface { display: flex; flex-direction: column; max-height: inherit; }
.command-search { display: flex; align-items: center; gap: .75rem; padding: .75rem 1rem; border-bottom: 1px solid var(--elevation-3); }
.command-search input { width: 100%; min-width: 0; padding: .5rem; border-radius: .375rem; background: transparent; }
.command-key, .command-footer kbd { border: 1px solid var(--elevation-3); border-radius: .25rem; padding: .125rem .375rem; font-size: .75rem; }
.command-palette :is(input, button):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.command-key:hover, .command-key:active { background: var(--elevation-2); }
.command-key:disabled { background: var(--elevation-1); color: var(--text-dim-1); cursor: not-allowed; }
.command-results { min-height: 0; overflow-y: auto; padding: .375rem; }
.command-option { display: flex; align-items: center; gap: .75rem; border-radius: .5rem; min-height: 2.5rem; padding: .375rem .625rem; cursor: pointer; }
.command-option[aria-selected="true"] { background: var(--elevation-3); }
.command-footer { display: flex; gap: 1rem; padding: .625rem 1rem; border-top: 1px solid var(--elevation-3); font-size: .75rem; }
</style>
