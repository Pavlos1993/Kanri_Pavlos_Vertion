<template>
  <button
    v-if="attachment && !failed"
    ref="preview"
    type="button"
    :aria-label="file ? `Open ${attachment.name}` : `Open card ${card?.name}`"
    class="bg-elevation-2 block overflow-hidden rounded-md"
    :class="file ? 'aspect-[4/3] w-28 max-w-full shrink-0' : 'mb-1 aspect-[16/7] w-full'"
    @click="emit('open')"
  >
    <img v-if="source" :src="source" :alt="attachment.name" class="block size-full" :class="file ? 'object-contain' : 'object-cover'" draggable="false" />
  </button>
</template>

<script setup lang="ts">
import type { Card, CardAttachment } from "@/types/kanban-types";
import { cardPreviewAttachment, isPreviewableAttachment, loadCardPreview } from "@/utils/cardPreviews";

const props = defineProps<{ card?: Card; file?: CardAttachment }>();
const emit = defineEmits<{ open: [] }>();
const preview = ref<HTMLButtonElement>();
const visible = ref(false);
const failed = ref(false);
const source = ref("");
const attachment = computed(() => props.file
  ? isPreviewableAttachment(props.file) ? props.file : undefined
  : props.card ? cardPreviewAttachment(props.card) : undefined);
const previewKey = computed(() => {
  const file = attachment.value;
  return file ? `${file.id}:${file.trelloPreview?.connectionId ?? ""}:${file.trelloPreview?.id ?? file.name}` : "";
});

watch(preview, (button, _, cleanup) => {
  visible.value = false;
  if (!button) return;
  const observer = new IntersectionObserver(([entry]) => {
    visible.value = entry.isIntersecting;
  }, { rootMargin: "160px" });
  observer.observe(button);
  cleanup(() => observer.disconnect());
}, { flush: "post" });

watch(previewKey, () => { failed.value = false; });
watch([previewKey, visible], async ([key, isVisible], old, cleanup) => {
  const file = attachment.value;
  if (key !== old?.[0]) {
    if (source.value) URL.revokeObjectURL(source.value);
    source.value = "";
  }
  if (!key || !isVisible || !file || source.value) return;
  let cancelled = false;
  cleanup(() => { cancelled = true; });
  try {
    const image = await loadCardPreview(file);
    if (!cancelled) {
      const first = new Uint8Array(image, 0, Math.min(12, image.byteLength));
      const type = first[0] === 0xff ? "image/jpeg" : first[0] === 0x89 ? "image/png"
        : first[0] === 0x47 ? "image/gif" : "image/webp";
      source.value = URL.createObjectURL(new Blob([image], { type }));
    }
  } catch {
    if (!cancelled) failed.value = true;
  }
}, { immediate: true });

onBeforeUnmount(() => {
  if (source.value) URL.revokeObjectURL(source.value);
});
</script>
