<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger
      class="bg-elevation-1 bg-elevation-2-hover relative grid size-8 shrink-0 place-items-center rounded-lg"
      :aria-label="unread ? `Notifications, ${unread} unread` : 'Notifications'"
    >
      <PhBell class="size-5" aria-hidden="true" />
      <span
        v-if="unread"
        class="bg-accent text-buttons absolute -right-1 -top-1 min-w-4 rounded-full px-1 text-[10px] font-semibold"
        aria-hidden="true"
      >{{ unread > 99 ? "99+" : unread }}</span>
    </PopoverTrigger>
    <PopoverPortal to=".default-layout">
      <PopoverContent
        align="end"
        @close-auto-focus="restoreFocus"
        :side-offset="9"
        aria-label="Board notifications"
        class="kanri-desktop-dialog bg-elevation-1 text-normal z-[99999] w-[min(23rem,calc(100vw-1.5rem))] p-4 outline-none"
      >
        <div class="mb-3 flex items-center justify-between gap-2">
          <h2 class="text-base font-semibold">Notifications</h2>
          <button
            type="button"
            class="bg-elevation-2 bg-elevation-3-hover rounded-md px-2 py-1 text-sm"
            :aria-expanded="showRules"
            @click="showRules = !showRules"
          >{{ showRules ? "Back to inbox" : "Rules" }}</button>
        </div>

        <div v-if="showRules" class="flex flex-col gap-3 text-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span>Default deadline reminder</span>
            <ThemedPicker
              :model-value="state.defaultReminder"
              :options="deadlineReminderOptions"
              label="Default deadline reminder"
              @update:model-value="emit('defaultReminder', $event)"
            />
          </div>
          <label class="flex items-center gap-2">
            <input
              type="checkbox"
              :checked="state.desktop"
              @change="emit('desktop', ($event.target as HTMLInputElement).checked)"
            />
            Show desktop alerts for deadlines and agent replies
          </label>
          <p class="text-dim-1 text-xs">
            These rules apply to this board. Use Reminders and repeat on a card to
            override the default. Keep this board open to receive reminders.
          </p>
        </div>

        <template v-else>
          <button
            v-if="unread"
            type="button"
            class="bg-elevation-2 bg-elevation-3-hover mb-2 rounded-md px-2 py-1 text-sm"
            @click="emit('readAll')"
          >Mark all as read</button>
          <p v-if="!state.inbox.length" class="text-dim-1 py-3 text-sm">
            Deadline reminders and agent replies for this board will appear here.
          </p>
          <ul v-else class="max-h-[min(55vh,24rem)] overflow-auto">
            <li v-for="entry in state.inbox" :key="entry.id" class="border-elevation-3 border-t">
              <button
                type="button"
                class="bg-elevation-2-hover flex w-full flex-col gap-0.5 rounded px-2 py-2 text-left text-sm"
                @click="openEntry(entry)"
              >
                <span :class="{ 'font-semibold': !entry.read }">{{ entry.title }}</span>
                <span class="text-dim-1 text-xs">
                  {{ entry.kind === "agent_reply" ? (entry.read ? "Agent reply" : "Unread agent reply") : (entry.read ? "Deadline" : "Unread deadline") }} ·
                  {{ new Date(entry.dueAt).toLocaleString() }}
                </span>
              </button>
            </li>
          </ul>
        </template>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { PhBell } from "@phosphor-icons/vue";
import {
  deadlineReminderOptions,
  type BoardNotifications,
  type DeadlineNotification,
} from "@/utils/boardNotifications";

const props = defineProps<{ state: BoardNotifications }>();
const emit = defineEmits<{
  defaultReminder: [value: string];
  desktop: [enabled: boolean];
  readAll: [];
  openEntry: [entry: DeadlineNotification];
}>();

const open = ref(false);
const showRules = ref(false);
const unread = computed(() => props.state.inbox.filter((entry) => !entry.read).length);

let openingBoardAgent = false;

function restoreFocus(event: Event) {
  if (openingBoardAgent) event.preventDefault();
  openingBoardAgent = false;
}

function openEntry(entry: DeadlineNotification) {
  openingBoardAgent = Boolean(entry.boardAgent);
  open.value = false;
  emit("openEntry", entry);
}
</script>
