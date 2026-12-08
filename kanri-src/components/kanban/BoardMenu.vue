<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger as-child>
      <button type="button" class="board-menu-trigger" aria-label="Board menu">
        <PhDotsThree class="size-6" weight="bold" aria-hidden="true" />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuPortal to=".default-layout">
      <DropdownMenuContent class="board-menu custom-scrollbar" aria-label="Board menu"
        align="end" :side-offset="6" :collision-padding="8">
        <DropdownMenuGroup v-for="group in groups" :key="group.label" class="board-menu-group" :aria-label="group.label || undefined">
          <DropdownMenuLabel v-if="group.label" class="board-menu-label">{{ group.label }}</DropdownMenuLabel>
          <div v-for="item in group.items" :key="item.id" class="board-menu-row" role="presentation">
            <DropdownMenuItem class="board-menu-item"
              :disabled="item.disabled" :aria-current="item.current ? 'true' : undefined"
              :aria-keyshortcuts="item.pinnable && !item.disabled ? 'ArrowRight' : undefined"
              :data-danger="item.danger || undefined" @select="item.select" @keydown.right="focusPin">
              <component :is="item.icon" aria-hidden="true" class="board-menu-icon" />
              <span class="board-menu-text">{{ item.label }}</span>
              <kbd v-if="item.shortcut" class="board-menu-shortcut">{{ item.shortcut }}</kbd>
              <PhCheck v-if="item.current" class="size-4 shrink-0" aria-hidden="true" />
            </DropdownMenuItem>
            <button v-if="item.pinnable" type="button" class="board-menu-pin"
              :disabled="item.disabled" :aria-pressed="pinnedIds.includes(item.id)"
              :aria-label="`Pin ${item.label} to toolbar`"
              :title="pinnedIds.includes(item.id) ? 'Unpin from toolbar' : 'Pin to toolbar'"
              @click.stop="emit('toggle-shortcut', item.id)" @keydown.left.stop.prevent="focusItem">
              <PhPushPin class="size-4" :weight="pinnedIds.includes(item.id) ? 'fill' : 'regular'" aria-hidden="true" />
            </button>
          </div>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>

<script lang="ts">
import type { Component } from "vue";

export interface BoardMenuGroup {
  label: string;
  items: Array<{
    id: string;
    label: string;
    icon: Component;
    select: () => void;
    disabled?: boolean;
    current?: boolean;
    danger?: boolean;
    shortcut?: string;
    pinnable?: boolean;
  }>;
}
</script>

<script setup lang="ts">
import { PhCheck, PhDotsThree, PhPushPin } from "@phosphor-icons/vue";
import {
  DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger,
} from "radix-vue";

withDefaults(defineProps<{
  groups: BoardMenuGroup[];
  pinnedIds?: string[];
}>(), { pinnedIds: () => [] });
const emit = defineEmits<{ "toggle-shortcut": [id: string] }>();
function focusPin(event: KeyboardEvent) {
  const item = event.currentTarget as HTMLElement;
  const pin = item.nextElementSibling;
  if (pin instanceof HTMLButtonElement && !pin.disabled) {
    event.preventDefault();
    pin.focus();
  }
}

function focusItem(event: KeyboardEvent) {
  const pin = event.currentTarget as HTMLButtonElement;
  (pin.previousElementSibling as HTMLElement | null)?.focus();
}
</script>

<style>
/* Hallmark · component: board menu · theme: Kanri · v2.0.0 */
/* The dropdown stays anchored and scrolls inside the space Radix measures. */
.board-menu-trigger {
  display: grid;
  place-items: center;
  min-width: 2.5rem;
  min-height: 2.5rem;
  border-radius: .5rem;
  background: var(--elevation-1);
  color: var(--text);
}
.board-menu-trigger:hover, .board-menu-trigger[data-state="open"] { background: var(--elevation-3); }
.board-menu-trigger:active { background: var(--elevation-2); }
.board-menu-trigger:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.board-menu {
  z-index: 99999;
  width: min(19rem, calc(100dvw - 1rem), var(--radix-dropdown-menu-content-available-width, 19rem));
  max-height: min(36rem, calc(100dvh - 1rem), var(--radix-dropdown-menu-content-available-height, 36rem));
  overflow: auto;
  overscroll-behavior: contain;
  box-sizing: border-box;
  padding: .375rem;
  border: 1px solid var(--desktop-edge);
  border-radius: .75rem;
  background: var(--elevation-1);
  color: var(--text);
  box-shadow: var(--desktop-shadow);
  scrollbar-width: thin;
}
.board-menu-group + .board-menu-group { margin-top: .25rem; padding-top: .25rem; border-top: 1px solid var(--elevation-3); }
.board-menu-label { padding: .375rem .625rem .25rem; color: var(--text-dim-1); font-size: .75rem; font-weight: 600; }
.board-menu-item {
  display: flex;
  align-items: center;
  gap: .55rem;
  min-height: 2.125rem;
  padding: .3rem .6rem;
  border-radius: .4rem;
  font-size: .875rem;
  cursor: pointer;
}
.board-menu-row { display: flex; align-items: stretch; gap: .125rem; }
.board-menu-row > .board-menu-item { flex: 1; min-width: 0; }
.board-menu-pin {
  display: grid;
  place-items: center;
  flex: 0 0 2.125rem;
  border-radius: .4rem;
  color: var(--text-dim-1);
  cursor: pointer;
}
.board-menu-pin[aria-pressed="true"] { color: var(--accent); }
.board-menu-pin:hover:not(:disabled) { background: var(--elevation-3); color: var(--accent); }
.board-menu-pin:active:not(:disabled) { background: var(--elevation-2); }
.board-menu-pin:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.board-menu-pin:disabled { background: var(--elevation-1); color: var(--text-dim-2); cursor: not-allowed; }
@media (hover: hover) {
  .board-menu-row:not(:hover, :focus-within) .board-menu-pin[aria-pressed="false"] { opacity: 0; }
}
.board-menu-icon { width: 1.125rem; height: 1.125rem; flex: none; color: var(--text-dim-1); }
.board-menu-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.board-menu-shortcut { color: var(--text-dim-1); font-size: .6875rem; white-space: nowrap; }
.board-menu-item:is(:focus-visible, [data-highlighted]) { background: var(--elevation-3); outline: 1px solid var(--accent); outline-offset: -1px; }
.board-menu-item:active { background: var(--elevation-2); }
.board-menu-item[data-danger] :is(.board-menu-icon, .board-menu-text) {
  color: color-mix(in srgb, var(--kanri-card-red) 60%, var(--text));
}
.board-menu-item[data-disabled] { color: var(--text-dim-2); background: var(--elevation-1); cursor: not-allowed; }
@media (max-width: 360px) {
  .board-menu-shortcut { display: none; }
}
</style>
