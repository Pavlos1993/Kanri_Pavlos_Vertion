<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger
      class="bg-elevation-1 bg-elevation-2-hover grid size-8 shrink-0 place-items-center rounded-lg"
      aria-label="Talk to board agent"
      title="Talk to board agent"
    >
      <PhMicrophone class="size-5" aria-hidden="true" />
    </PopoverTrigger>
    <PopoverPortal to=".default-layout">
      <PopoverContent
        align="end"
        :side-offset="9"
        aria-label="Board agent"
        class="kanri-desktop-dialog bg-elevation-1 text-normal z-[99999] max-h-[var(--radix-popover-content-available-height)] w-[min(28rem,calc(100vw-1.5rem))] overflow-auto p-4 outline-none"
      >
        <h2 class="mb-3 text-base font-semibold">Talk to {{ agentName }}</h2>
        <div v-if="messages.length" ref="chat" role="log" aria-label="Board agent conversation"
          class="mb-3 grid max-h-56 gap-2 overflow-auto text-sm">
          <div v-for="entry in messages" :key="entry.id" class="bg-elevation-2 min-w-0 rounded-md p-2">
            <p class="mb-0.5 text-xs font-semibold">{{ entry.author === "me" ? "You" : agentName }}</p>
            <KanbanAgentMarkdown v-if="entry.author === 'agent'" :text="entry.text" />
            <p v-else class="whitespace-pre-wrap break-words">{{ entry.text }}</p>
          </div>
        </div>
        <p v-else class="text-dim-1 mb-3 text-sm">Ask about this board, or ask the agent to create, move, complete, or edit a card.</p>
        <form class="grid gap-3 text-sm" @submit.prevent="send">
          <VoiceInput :disabled="pending" @transcript="appendTranscript" @busy="recording = $event" />
          <label class="grid gap-1">
            Message
            <textarea v-model="message" rows="3" maxlength="7900" class="bg-elevation-2 border-elevation-3 rounded-md border p-2" />
          </label>
          <p v-if="pending" role="status" class="text-dim-1 text-xs">Waiting for {{ agentName }}…</p>
          <button type="submit" class="bg-accent text-buttons justify-self-end rounded-md px-3 py-1.5 font-semibold disabled:opacity-50"
            :disabled="pending || recording || !message.trim()"
          >Send to {{ agentName }}</button>
        </form>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { PhMicrophone } from "@phosphor-icons/vue";
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from "radix-vue";
import type { CardComment } from "@/types/kanban-types";

const props = defineProps<{ agentName: string; messages: CardComment[]; pending: boolean }>();
const open = defineModel<boolean>("open");
const emit = defineEmits<{ send: [message: string] }>();
const recording = ref(false);
const message = ref("");
const chat = ref<HTMLElement>();

watch(open, (visible) => {
  if (!visible) recording.value = false;
});
watch(chat, scrollToLatest, { flush: "post" });
watch(() => props.messages.length, () => {
  if (!chat.value || chat.value.scrollHeight - chat.value.clientHeight - chat.value.scrollTop < 180) scrollToLatest();
});

async function scrollToLatest() {
  await nextTick();
  if (chat.value) chat.value.scrollTop = chat.value.scrollHeight;
}

function appendTranscript(text: string) {
  message.value = [message.value.trimEnd(), text].filter(Boolean).join(" ").slice(0, 7900);
}

function send() {
  const text = message.value.trim();
  if (props.pending || recording.value || !text) return;
  emit("send", text);
  message.value = "";
}
</script>
