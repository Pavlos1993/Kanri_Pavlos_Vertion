<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev> -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2025 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <transition name="modal-fade" :css="animate">
    <div
      :class="{ 'modal-scrim-strong': !blurBackground }"
      class="modal z-huge size-screen inset-0 flex flex-col items-center justify-center modal-scrim bg-clip-padding"
      @click.self="clickOutsideClose ? $emit('closeModal') : () => {}"
    >
      <div
        ref="panel"
        :role="manageFocus ? 'dialog' : undefined"
        :aria-modal="manageFocus && active ? 'true' : undefined"
        :aria-labelledby="labelledBy"
        :tabindex="manageFocus ? -1 : undefined"
        class="kanri-desktop-dialog bg-elevation-1 min-h-content min-w-content max-w-[calc(100%-1rem)] rounded-md py-4 pl-8 pr-6 shadow-lg"
      >
        <slot class="p-4" name="content" />
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import emitter from "@/utils/emitter";

const props = withDefaults(
  defineProps<{
    blurBackground?: boolean;
    clickOutsideToClose?: boolean;
    manageFocus?: boolean;
    active?: boolean;
    labelledBy?: string;
    animate?: boolean;
  }>(),
  {
    blurBackground: true,
    clickOutsideToClose: true,
    animate: true,
  }
);

const clickOutsideClose = ref(props.clickOutsideToClose);
const panel = ref<HTMLElement | null>(null);
let returnFocus: HTMLElement | null = null;

watch(
  () => props.active,
  async (active) => {
    if (!props.manageFocus) return;
    if (active) returnFocus = document.activeElement as HTMLElement | null;
    await nextTick();
    if (active && props.active) {
      panel.value?.focus({ preventScroll: true });
    } else if (!props.active) {
      const target =
        returnFocus?.isConnected && returnFocus !== document.body
          ? returnFocus
          : document.querySelector<HTMLElement>("[data-board-focus-return]");
      target?.focus({ preventScroll: true });
      returnFocus = null;
    }
  }
);

function trapTab(event: KeyboardEvent, element: HTMLElement) {
  const selector =
    'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, a[href], [contenteditable="true"], [tabindex]:not([tabindex="-1"])';
  const candidates = Array.from(
    element.querySelectorAll<HTMLElement>(selector)
  ).filter(
    (entry) =>
      entry.tabIndex >= 0 &&
      entry.getClientRects().length > 0 &&
      (!(entry instanceof HTMLInputElement) ||
        entry.type !== "radio" ||
        entry.checked)
  );
  const first = candidates[0];
  const last = candidates.at(-1);
  const focused = document.activeElement;
  if (!first || !last) {
    event.preventDefault();
    element.focus();
  } else if (
    !element.contains(focused) ||
    focused === element ||
    (event.shiftKey ? focused === first : focused === last)
  ) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

const emit = defineEmits<{
  (e: "closeModal"): void;
  (e: "enterKeyPressed"): void;
}>();

onMounted(() => {
  document.addEventListener("keydown", keyDownListener);

  emitter.on("modalPreventClickOutsideClose", () => {
    clickOutsideClose.value = false;
  });

  emitter.on("modalEnableClickOutsideClose", () => {
    clickOutsideClose.value = true;
  });
});

onBeforeUnmount(() => {
  document.removeEventListener("keydown", keyDownListener);

  emitter.off("modalPreventClickOutsideClose");
  emitter.off("modalEnableClickOutsideClose");
});

watch(props, (_, newData) => {
  clickOutsideClose.value = newData.clickOutsideToClose;
});

const keyDownListener = (e: KeyboardEvent) => {
  if (
    e.defaultPrevented ||
    (e.target instanceof Element &&
      e.target.closest("[data-kanri-picker-content]"))
  )
    return;
  const element = panel.value;
  if (!element?.getClientRects().length || (props.manageFocus && !props.active))
    return;
  if (props.manageFocus && e.key === "Tab") {
    trapTab(e, element);
    return;
  }
  if (e.key === "Escape") {
    emit("closeModal");
  } else if (e.key === "Enter") {
    emit("enterKeyPressed");
  }
};
</script>

<style>
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.16s ease-out;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

.modal-scrim-strong {
  background-color: rgb(16 16 18 / 62%);
}

.modal {
  position: fixed;
  max-width: 100%;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
}

.z-huge {
  z-index: 10000000;
}
</style>
