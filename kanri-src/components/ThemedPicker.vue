<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <SelectRoot
    :model-value="modelValue"
    :disabled="disabled"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <SelectTrigger class="kanri-picker-trigger" :aria-label="label">
      <SelectValue class="min-w-0 break-words" :placeholder="placeholder">
        {{ selectedLabel || placeholder }}
      </SelectValue>
      <SelectIcon as-child>
        <PhCaretDown class="size-4 shrink-0" aria-hidden="true" />
      </SelectIcon>
    </SelectTrigger>
    <SelectContent
      class="kanri-picker-menu"
      position="popper"
      align="end"
      :side-offset="4"
      data-kanri-picker-content
    >
      <SelectViewport class="kanri-picker-viewport">
        <SelectItem
          v-for="option in options"
          :key="option.value"
          class="kanri-picker-option"
          :value="option.value"
        >
          <SelectItemText>{{ option.label }}</SelectItemText>
          <SelectItemIndicator>
            <PhCheck class="size-4" aria-hidden="true" />
          </SelectItemIndicator>
        </SelectItem>
      </SelectViewport>
    </SelectContent>
  </SelectRoot>
</template>

<script setup lang="ts">
import { PhCaretDown, PhCheck } from "@phosphor-icons/vue";
import {
  SelectContent,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from "radix-vue";

const props = defineProps<{
  modelValue: string;
  options: Array<{ value: string; label: string }>;
  label: string;
  placeholder?: string;
  disabled?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const selectedLabel = computed(
  () => props.options.find(({ value }) => value === props.modelValue)?.label
);
</script>

<style>
.kanri-picker-trigger {
  @apply inline-flex min-h-9 min-w-32 max-w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1 text-left text-sm;
  background: var(--elevation-3);
  border-color: var(--text-dim-3);
  color: var(--text);
}
.kanri-picker-trigger:hover:not(:disabled) {
  background: var(--elevation-2);
}
.kanri-picker-trigger:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
.kanri-picker-menu {
  @apply overflow-auto rounded-md border p-1 shadow-lg;
  z-index: 10000002;
  min-width: var(--radix-select-trigger-width);
  max-width: var(--radix-select-content-available-width);
  max-height: min(16rem, var(--radix-select-content-available-height));
  background: var(--elevation-1, var(--kanri-startup-surface));
  border-color: var(--text-dim-3, var(--kanri-focus-light));
  color: var(--text, var(--kanri-focus-light));
}
.kanri-picker-viewport {
  background: var(--elevation-1, var(--kanri-startup-surface));
  color: var(--text, var(--kanri-focus-light));
}
.kanri-picker-option {
  @apply flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-sm;
  outline: none;
}
.kanri-picker-option[data-highlighted] {
  background: var(--kanri-selection);
  color: var(--kanri-selection-ink);
}
.kanri-picker-option[data-state="checked"] {
  font-weight: 600;
}
</style>
