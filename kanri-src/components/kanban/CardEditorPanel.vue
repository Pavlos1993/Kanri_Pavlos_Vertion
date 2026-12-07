<template>
  <details class="card-editor-panel" :open="open" @toggle="emit('toggle', ($event.currentTarget as HTMLDetailsElement).open)">
    <summary class="panel-heading">
      <component :is="icon" class="size-5 shrink-0" aria-hidden="true" />
      <span class="min-w-0 break-words">{{ title }}</span>
      <span v-if="count !== undefined" class="text-dim-1 text-sm font-normal">{{ count }}</span>
      <PhCaretRight class="panel-caret ml-auto size-4 shrink-0" aria-hidden="true" />
    </summary>
    <div class="mt-2 min-w-0">
      <slot />
    </div>
  </details>
</template>

<script setup lang="ts">
import { PhCaretRight } from "@phosphor-icons/vue";
import type { Component } from "vue";

defineProps<{ title: string; icon: Component; count?: number; open?: boolean }>();
const emit = defineEmits<{ toggle: [open: boolean] }>();
</script>

<style scoped>
.card-editor-panel {
  background: var(--elevation-1);
  border-color: var(--elevation-3);
  @apply min-w-0 rounded-md border p-2;
}
.panel-heading { list-style: none; @apply flex cursor-pointer items-center gap-2 font-semibold; }
.panel-heading::-webkit-details-marker { display: none; }
.card-editor-panel[open] .panel-caret { transform: rotate(90deg); }
.panel-heading:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
</style>
