<template>
  <details class="card-editor-panel" :open="open" @toggle="emit('toggle', ($event.currentTarget as HTMLDetailsElement).open)">
    <summary class="panel-heading">{{ count === undefined ? title : `${title} (${count})` }}</summary>
    <div class="mt-2 min-w-0">
      <slot />
    </div>
  </details>
</template>

<script setup lang="ts">
defineProps<{ title: string; count?: number; open?: boolean }>();
const emit = defineEmits<{ toggle: [open: boolean] }>();
</script>

<style scoped>
.card-editor-panel {
  background: var(--elevation-1);
  border-color: var(--elevation-3);
  @apply min-w-0 rounded-md border p-2;
}
.panel-heading { @apply cursor-pointer font-semibold; }
.panel-heading:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
</style>
