<template>
  <div v-if="background" class="space-y-2 border-b border-elevation-3 pb-3 text-sm">
    <img :src="convertFileSrc(background.src)" alt="Selected board background" class="h-36 w-full rounded-md object-cover" @error="$emit('error', 'Could not preview this image. You can choose a different local image.')" />
    <div class="flex flex-wrap items-center justify-between gap-2">
      <button v-if="background.photoCredit" type="button" class="underline" @click="showSource">
        {{ background.photoCredit.photographer || "Image source" }}<template v-if="background.photoCredit.license"> · {{ background.photoCredit.license }}</template>
      </button>
      <span v-else>Local image</span>
      <div class="flex gap-2">
        <button type="button" class="rounded bg-elevation-2 px-2 py-1" :disabled="busy" @click="$emit('replace')">Replace with local image</button>
        <button type="button" class="rounded bg-elevation-2 px-2 py-1" :disabled="busy" @click="$emit('remove')">Remove</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type { BackgroundSettings } from "@/types/kanban-types";
const props = defineProps<{ background: BackgroundSettings | null; busy: boolean }>();
const emit = defineEmits<{ replace: []; remove: []; error: [message: string] }>();
async function showSource() {
  const url = props.background?.photoCredit?.url;
  if (!url) return;
  try { await invoke("open_card_link", { url }); }
  catch { emit("error", "Could not open the image source."); }
}
</script>
