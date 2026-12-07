<template>
  <details ref="details" class="border-elevation-3 rounded-lg border p-2" @toggle="expanded = ($event.target as HTMLDetailsElement).open">
    <summary class="cursor-pointer font-semibold">
      Linked cards<span v-if="blocked" class="ml-2 text-sm text-amber-500">Blocked</span>
      <span v-if="children.length" class="text-dim-1 ml-2 text-sm">{{ completeChildren }}/{{ children.length }} subcards complete</span>
    </summary>
    <div v-if="expanded" class="mt-3 grid gap-3 text-sm">
      <section v-for="group in groups" :key="group.label">
        <h3 class="font-semibold">{{ group.label }}</h3>
        <ul v-if="group.items.length" class="mt-1 grid gap-1">
          <li v-for="entry in group.items" :key="entry.id" class="flex items-center justify-between gap-2">
            <button type="button" class="min-w-0 break-words text-left hover:underline" @click="emit('openCard', entry.id)">
              {{ entry.card.name }} <span class="text-dim-1">· {{ entry.column.title }}<template v-if="entry.card.isDueDateCompleted"> · Complete</template></span>
            </button>
            <button v-if="group.remove" type="button" class="text-dim-1 shrink-0 rounded px-2 py-1 hover:underline"
              :aria-label="`Unlink ${entry.card.name} from ${group.label}`" @click="group.remove(entry.id)">Unlink</button>
          </li>
        </ul>
        <p v-else class="text-dim-1">{{ group.empty }}</p>
      </section>
      <form class="grid gap-2 border-t border-elevation-3 pt-2" @submit.prevent="link">
        <ThemedPicker v-model="relation" :options="relationOptions" label="Relationship type" />
        <label class="grid gap-1">Find a card
          <input v-model="query" type="search" placeholder="Search title or list" class="bg-elevation-2 rounded p-2" />
        </label>
        <ThemedPicker v-model="target" :options="matches" label="Card to link" placeholder="Choose a card" :disabled="!matches.length" />
        <button type="submit" class="bg-elevation-2 bg-elevation-3-hover justify-self-start rounded px-3 py-1 disabled:opacity-50" :disabled="!target">Link card</button>
      </form>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="create">
        <label class="grid flex-1 gap-1">New subcard
          <input v-model.trim="newTitle" maxlength="500" placeholder="Subcard title" class="bg-elevation-2 rounded p-2" />
        </label>
        <button type="submit" class="bg-elevation-2 bg-elevation-3-hover rounded px-3 py-1 disabled:opacity-50" :disabled="!newTitle">Create subcard</button>
      </form>
      <p v-if="error" role="alert" class="text-amber-500">{{ error }}</p>
    </div>
  </details>
</template>

<script setup lang="ts">
import type { Card } from "@/types/kanban-types";
import type { CardEntry, CardIndex } from "@/utils/cardRelationships";

const props = defineProps<{
  card: Card;
  index: CardIndex;
  blocked: boolean;
  onLink: (kind: string, target: string, remove?: boolean) => string | undefined;
  onCreate: (title: string) => string | undefined;
}>();
const emit = defineEmits<{ openCard: [id: string] }>();
const expanded = ref(false);
const details = ref<HTMLDetailsElement>();

function reveal() {
  if (!details.value) return;
  details.value.open = true;
  details.value.querySelector("summary")?.focus({ preventScroll: true });
  details.value.scrollIntoView({ block: "nearest" });
}

defineExpose({ reveal });

const relation = ref("blocker");
const query = ref("");
const target = ref("");
const newTitle = ref("");
const error = ref("");
const relationOptions = [
  { value: "blocker", label: "Blocked by this card" },
  { value: "parent", label: "Set parent card" },
  { value: "child", label: "Link a subcard" },
];
const children = computed(() => props.card.id ? [...props.index.values()].filter((entry) => entry.card.parentCardId === props.card.id) : []);
const completeChildren = computed(() => children.value.filter(({ card }) => card.isDueDateCompleted).length);
const groups = computed(() => {
  const parent = props.card.parentCardId && props.index.get(props.card.parentCardId);
  const blockers = (props.card.blockedBy ?? []).flatMap((id) => {
    const entry = props.index.get(id);
    return entry ? [entry] : [];
  });
  const dependents = [...props.index.values()].filter((entry) => props.card.id && entry.card.blockedBy?.includes(props.card.id));
  const group = (label: string, items: CardEntry[], empty: string, kind?: string) => ({
    label, items, empty, remove: kind ? (id: string) => { error.value = props.onLink(kind, id, true) ?? ""; } : undefined,
  });
  return [
    group("Blocked by", blockers, "No blockers.", "blocker"),
    group("Blocks", dependents, "No dependent cards."),
    group("Parent", parent ? [parent] : [], "No parent.", "parent"),
    group("Subcards", children.value, "No subcards.", "child"),
  ];
});
const matches = computed(() => {
  const search = query.value.toLowerCase().trim();
  return [...props.index.values()]
    .filter(({ id, card, column }) => id !== props.card.id && `${card.name} ${column.title}`.toLowerCase().includes(search))
    .slice(0, 25).map(({ id, card, column }) => ({ value: id, label: `${card.name} · ${column.title}` }));
});
watch([query, relation], () => { target.value = ""; error.value = ""; });

function link() {
  error.value = props.onLink(relation.value, target.value) ?? "";
  if (!error.value) { target.value = ""; query.value = ""; }
}

function create() {
  error.value = props.onCreate(newTitle.value) ?? "";
  if (!error.value) newTitle.value = "";
}
</script>
