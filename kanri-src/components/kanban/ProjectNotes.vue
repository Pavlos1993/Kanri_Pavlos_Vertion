<template>
  <section class="kanri-desktop-panel bg-elevation-1 max-w-3xl space-y-3 p-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-xl font-semibold">Project notes</h2>
      <button v-if="!editing" type="button" class="bg-elevation-2 rounded-md px-3 py-1" @click="editing = true">
        {{ notes ? "Edit notes" : "Add notes" }}
      </button>
    </div>
    <form v-if="editing" class="grid gap-2" @submit.prevent="save">
      <label class="grid gap-1 text-sm">Notes
        <textarea v-model="draft" rows="12" maxlength="16000" class="bg-elevation-2 w-full rounded-md p-3" />
      </label>
      <p class="text-dim-1 text-xs">Markdown supports headings, lists, and links.</p>
      <div class="flex gap-2">
        <button type="submit" class="bg-accent text-buttons rounded-md px-3 py-1">Save notes</button>
        <button type="button" class="rounded-md px-3 py-1" @click="cancel">Cancel</button>
      </div>
    </form>
    <KanbanAgentMarkdown v-else-if="notes" :text="notes" />
    <p v-else class="text-dim-1 text-sm">Keep the project brief, decisions, and reference links here.</p>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ notes?: string }>();
const emit = defineEmits<{ save: [text: string] }>();
const editing = ref(false);
const draft = ref(props.notes ?? "");
watch(() => props.notes, (value) => { if (!editing.value) draft.value = value ?? ""; });

function cancel() {
  draft.value = props.notes ?? "";
  editing.value = false;
}

function save() {
  emit("save", draft.value.trim());
  editing.value = false;
}
</script>
