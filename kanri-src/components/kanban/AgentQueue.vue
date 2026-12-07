<template>
  <section class="kanri-desktop-panel bg-elevation-1 max-w-3xl space-y-3 p-4">
    <h2 class="text-xl font-semibold">Agent work queue</h2>
    <p v-if="!items.length" class="text-dim-1 text-sm">Assign an unfinished card to {{ agentName }} to add it here.</p>
    <ul v-else class="divide-y divide-elevation-3">
      <li v-for="item in items" :key="item.id" class="grid gap-2 py-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" class="text-left font-medium hover:underline" @click="emit('openCard', item.id)">
            {{ item.card.name }} <span class="text-dim-1 text-sm">· {{ item.column.title }}</span>
          </button>
          <span class="bg-elevation-2 rounded px-2 py-1 text-xs">{{ item.status }}</span>
        </div>
        <p v-if="item.blockers.length" class="text-dim-1 text-sm">Blocked by {{ item.blockers.join(", ") }}</p>
        <p v-else-if="item.reply" class="text-dim-1 line-clamp-2 text-sm">{{ item.reply }}</p>
        <form v-if="selected === item.id && item.canStart" class="grid gap-2" @submit.prevent="submit(item.id)">
          <label class="grid gap-1 text-sm">Agent instruction
            <textarea v-model="instruction" rows="3" maxlength="2000" class="bg-elevation-2 rounded-md p-2" required />
          </label>
          <div class="flex gap-2">
            <button type="submit" class="bg-accent text-buttons rounded-md px-3 py-1" :disabled="!instruction.trim()">Send instruction</button>
            <button type="button" class="rounded-md px-3 py-1" @click="selected = ''">Cancel</button>
          </div>
        </form>
        <button v-else-if="item.canStart" type="button" class="bg-elevation-2 justify-self-start rounded-md px-3 py-1 text-sm"
          @click="prepare(item.id)">{{ item.reply ? "Follow up" : "Start" }}</button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { CardEntry } from "@/utils/cardRelationships";

defineProps<{ agentName: string; items: Array<CardEntry & { status: string; blockers: string[]; reply?: string; canStart: boolean }> }>();
const emit = defineEmits<{ openCard: [id: string]; start: [id: string, instruction: string] }>();
const selected = ref("");
const instruction = ref("");

function prepare(id: string) {
  selected.value = id;
  instruction.value = "Review this card and suggest the next steps.";
}
function submit(id: string) {
  if (!instruction.value.trim()) return;
  emit("start", id, instruction.value.trim());
  selected.value = "";
}
</script>
