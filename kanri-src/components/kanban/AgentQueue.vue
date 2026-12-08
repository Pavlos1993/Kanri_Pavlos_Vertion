<template>
  <section class="agent-queue bg-elevation-1 border-elevation-3 flex min-h-0 min-w-0 flex-1 flex-col gap-3 rounded-[.875rem] border p-4" aria-labelledby="agent-queue-heading">
    <h2 id="agent-queue-heading" class="shrink-0 text-xl font-semibold">Agent work queue</h2>
    <p v-if="!items.length" class="text-dim-1 text-sm">Assign an unfinished card to {{ agentName }} to add it here.</p>
    <ul v-else class="divide-y divide-elevation-3 min-h-0 overflow-y-auto p-0.5">
      <li v-for="item in items" :key="item.id" class="grid gap-2 py-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" class="min-w-0 break-words text-left font-medium hover:underline" @click="emit('openCard', item.id)">
            {{ item.card.name }} <span class="text-dim-1 text-sm">({{ item.column.title }})</span>
          </button>
          <span class="bg-elevation-2 rounded px-2 py-1 text-xs">{{ item.status }}</span>
        </div>
        <p v-if="item.blockers.length" class="text-dim-1 break-words text-sm">Blocked by {{ item.blockers.join(", ") }}</p>
        <p v-else-if="item.reply" class="text-dim-1 line-clamp-2 break-words text-sm">{{ item.reply }}</p>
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

<style scoped>
/* Hallmark · component: work queue · theme: Kanri · v2.0.0 */
/* Critique: Use the notebook’s full-window workspace with a scrollable queue. */
.agent-queue :is(button, textarea):focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.agent-queue button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-height: 480px) {
  .agent-queue { flex: 1 0 auto; }
}
</style>
