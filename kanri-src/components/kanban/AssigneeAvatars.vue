<template>
  <div v-if="assignees.length || team.length" class="inline-flex max-w-full flex-wrap items-center gap-1">
    <span v-for="assignee in assignees" :key="assignee"
      class="grid size-5 place-items-center rounded-full text-[10px] font-semibold leading-none"
      :class="assignee === 'me' ? 'bg-sky-200 text-sky-950' : 'bg-emerald-200 text-emerald-950'"
      :aria-label="assignee === 'me' ? 'Assigned to me' : `Assigned to ${agentName}`"
      :title="assignee === 'me' ? 'Me' : agentName" role="img">
      <PhUser v-if="assignee === 'me'" class="size-3" aria-hidden="true" />
      <PhRobot v-else class="size-3.5" aria-hidden="true" />
    </span>
    <span v-for="member in team.slice(0, 5)" :key="member.id"
      class="bg-elevation-3 relative grid size-6 shrink-0 place-items-center overflow-hidden rounded-full text-[10px] font-semibold"
      :aria-label="`Assigned to ${label(member)}`" :title="label(member)" role="img">
      <span aria-hidden="true">{{ initials(member) }}</span>
      <img v-if="avatar(member) && !failed.has(member.id)" :src="avatar(member)" alt=""
        class="absolute inset-0 size-full object-cover" loading="lazy" referrerpolicy="no-referrer"
        @error="failed.add(member.id)" />
    </span>
    <span v-if="team.length > 5" class="text-dim-1 text-xs"
      :title="team.slice(5).map(label).join(', ')">+{{ team.length - 5 }}</span>
  </div>
</template>

<script setup lang="ts">
import { PhRobot, PhUser } from "@phosphor-icons/vue";
import type { CardAssignee, TrelloMember } from "@/types/kanban-types";
withDefaults(defineProps<{ assignees: CardAssignee[]; agentName?: string; team?: TrelloMember[] }>(), {
  agentName: "ChatGPT", team: () => [],
});
const failed = reactive(new Set<string>());
const label = (member: TrelloMember) => member.fullName || member.username || "Trello member";
const initials = (member: TrelloMember) => label(member).trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
function avatar(member: TrelloMember) {
  if (!member.avatarUrl) return;
  const match = /^https:\/\/trello-members\.s3\.amazonaws\.com(\/[a-z0-9/_-]+)(?:\/(?:30|50|170)\.png)?$/i.exec(member.avatarUrl);
  return match ? `https://trello-members.s3.amazonaws.com${match[1].replace(/\/$/, "")}/50.png` : undefined;
}
</script>
