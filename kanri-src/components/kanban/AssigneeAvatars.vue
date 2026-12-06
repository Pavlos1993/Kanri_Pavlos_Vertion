<template>
  <div v-if="assignees.length" class="inline-flex items-center gap-1">
    <span v-for="assignee in assignees" :key="assignee"
      class="grid size-5 place-items-center rounded-full text-[10px] font-semibold leading-none"
      :class="assignee === 'me' ? 'bg-sky-200 text-sky-950' : 'bg-emerald-200 text-emerald-950'"
      :aria-label="assignee === 'me' ? 'Assigned to me' : `Assigned to ${agentName}`"
      :title="assignee === 'me' ? 'Me' : agentName" role="img">
      <PhUser v-if="assignee === 'me'" class="size-3" aria-hidden="true" />
      <PhRobot v-else class="size-3.5" aria-hidden="true" />
    </span>
  </div>
</template>

<script setup lang="ts">
import { PhRobot, PhUser } from "@phosphor-icons/vue";
import type { CardAssignee } from "@/types/kanban-types";
withDefaults(defineProps<{ assignees: CardAssignee[]; agentName?: string }>(), { agentName: "ChatGPT" });
</script>
