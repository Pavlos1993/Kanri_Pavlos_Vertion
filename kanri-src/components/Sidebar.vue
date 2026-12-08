<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>, PwshLab, gitoak -->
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
  <nav
    :class="zIndexDown ? '' : 'z-50'"
    class="kanri-desktop-rail flex h-screen flex-col items-center justify-between overflow-hidden pb-5 pt-4"
  >
    <ModalNewBoard
      v-show="newBoardModalVisible"
      @closeModal="newBoardModalVisible = false"
    />
    <Teleport to=".default-layout">
      <ModalHelp
        v-show="helpModalVisible"
        :active="helpModalVisible"
        @closeModal="helpModalVisible = false"
      />
    </Teleport>

    <section id="items-top" class="flex flex-col items-center gap-2">
      <NuxtLink id="logo" to="/" aria-label="Brewlane home"
        class="rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
        <img src="/brewlane/brewlane-lime-icon.svg" alt="" width="36" height="36" />
      </NuxtLink>

      <Tooltip>
        <template #trigger>
          <button
            class="bg-elevation-2-hover transition-button rounded-md p-2"
            :aria-label="$t('components.sidebar.home')"
            :aria-current="$route.path === '/' ? 'page' : undefined"
            @click="$router.push('/')"
          >
            <PhHouse class="size-7" />
          </button>
        </template>

        <template #content>{{ $t("components.sidebar.home") }}</template>
      </Tooltip>

      <button type="button" class="bg-elevation-2-hover rounded-md p-2" aria-label="Find anything" aria-keyshortcuts="Control+k Meta+k" title="Find anything (Ctrl+K)" @click="$emit('openCommands')">
        <PhMagnifyingGlass class="size-7" aria-hidden="true" />
      </button>

      <Tooltip v-if="!showAddButton">
        <template #trigger>
          <button
            class="bg-elevation-2-hover transition-button rounded-md p-2"
            @click="$router.go(-1)"
          >
            <PhArrowBendUpLeft class="size-7" />
          </button>
        </template>

        <template #content>{{ $t("components.sidebar.back") }}</template>
      </Tooltip>

      <Tooltip v-if="showAddButton">
        <template #trigger>
          <button
            class="bg-elevation-2-hover transition-button rounded-md p-2"
            :aria-label="$t('components.sidebar.createNewBoard')"
            @click="newBoardModalVisible = true"
          >
            <IconPhPlusCircleDuotone class="text-accent size-7" />
          </button>
        </template>

        <template #content>{{
          $t("components.sidebar.createNewBoard")
        }}</template>
      </Tooltip>
    </section>

    <PinnedBar />

    <section id="icons-bottom" class="flex flex-col items-center gap-2">
      <Tooltip>
        <template #trigger>
          <nuxt-link to="/import" :aria-label="$t('components.sidebar.importExport')">
            <div class="bg-elevation-2-hover transition-button rounded-md p-2">
              <PhArrowsLeftRight class="size-7" />
            </div>
          </nuxt-link>
        </template>

        <template #content>{{
          $t("components.sidebar.importExport")
        }}</template>
      </Tooltip>

      <Tooltip>
        <template #trigger>
          <button
            class="bg-elevation-2-hover transition-button rounded-md p-2"
            @click="helpModalVisible = true"
            :aria-label="$t('components.sidebar.help')"
          >
            <PhQuestion class="size-7" />
          </button>
        </template>

        <template #content>{{ $t("components.sidebar.help") }}</template>
      </Tooltip>

      <Tooltip>
        <template #trigger>
          <nuxt-link to="/settings" :aria-label="$t('components.sidebar.settings')">
            <div class="bg-elevation-2-hover transition-button rounded-md p-2">
              <PhGearSix class="size-7" />
            </div>
          </nuxt-link>
        </template>

        <template #content>{{ $t("components.sidebar.settings") }}</template>
      </Tooltip>
    </section>
  </nav>
</template>

<script setup lang="ts">
import emitter from "@/utils/emitter";
import {
  PhArrowBendUpLeft,
  PhHouse,
  PhMagnifyingGlass,
  PhArrowsLeftRight,
  PhGearSix,
  PhQuestion,
} from "@phosphor-icons/vue";

defineEmits(["openCommands"]);

const router = useRouter();

const helpModalVisible = ref(false);
const newBoardModalVisible = ref(false);

const zIndexDown = ref(false);
const showAddButton = ref(true);

onMounted(async () => {
  document.addEventListener("keydown", keyDownListener);

  emitter.on("zIndexDown", () => {
    zIndexDown.value = true;
  });

  emitter.on("zIndexBack", () => {
    zIndexDown.value = false;
  });

  emitter.on("openKanbanPage", () => {
    updateAddButton();
  });

  emitter.on("closeKanbanPage", () => {
    updateAddButton();
  });

  emitter.on("showSidebarBackArrow", () => {
    showAddButton.value = false;
  });

  emitter.on("hideSidebarBackArrow", () => {
    showAddButton.value = true;
  });
});

onBeforeUnmount(() => {
  document.removeEventListener("keydown", keyDownListener);

  emitter.off("updateColors");
  emitter.off("zIndexDown");
  emitter.off("zIndexBack");
  emitter.off("openKanbanPage");
  emitter.off("closeKanbanPage");
  emitter.off("showSidebarBackArrow");
  emitter.off("hideSidebarBackArrow");
});

const keyDownListener = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    helpModalVisible.value = true;
    return;
  }
};

const updateAddButton = () => {
  const currentPath = router.currentRoute.value.path;

  if (currentPath.endsWith("/")) showAddButton.value = true;
  else showAddButton.value = false;
};
</script>

<style scoped>
.bg-sidebar {
  background: radial-gradient(
    circle at top left,
    var(--elevation-1) 10%,
    transparent
  );
}
</style>
