<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>, gitoak, PwshLab -->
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
  <div class="kanri-desktop-home overflow-auto px-6 pt-6">
    <ModalRenameBoard
      v-show="renameBoardModalVisible"
      @closeModal="renameBoardModalVisible = false"
      @renameBoard="renameBoard"
    />

    <ModalConfirmation
      v-show="deleteBoardModalVisible"
      :close-button-text="$t('general.cancelAction')"
      :confirm-button-text="$t('general.deleteAction')"
      :description="
        $t('pages.index.deleteActionConfirmationText', {
          boardName: boards[boardToBeDeletedIndex]?.title,
        })
      "
      :title="$t('pages.index.deleteActionConfirmationHeading')"
      @closeModal="
        deleteBoardModalVisible = false;
        boardToBeDeletedIndex = -1;
      "
      @confirmAction="deleteBoard"
    />

    <ModalChangelog
      v-show="changelogModalVisible"
      @closeModal="changelogModalVisible = false"
    />

    <header class="kanri-home-header">
      <h1 class="text-3xl font-semibold tracking-tight">{{ $t("pages.index.boardsHeading") }}</h1>
      <div class="kanri-home-actions">
        <NuxtLink to="/workspace" class="kanri-home-action">
          <PhMagnifyingGlass class="size-4" aria-hidden="true" />
          Search cards
        </NuxtLink>
        <TrelloAccount />
        <KanbanNotificationBell />
        <NuxtLink to="/plan" class="kanri-home-action kanri-home-action-primary">
          <PhSparkle class="size-4" aria-hidden="true" />
          Plan with AI
        </NuxtLink>
      </div>
    </header>
    <p v-if="editSortWarning" class="mt-3 text-red-500">
      {{ $t("pages.index.editSortWarning") }}
    </p>

    <section
      v-if="!(boards.length === 0 && loading === false)"
      id="filters"
      class="mt-4"
    >
      <div
        class="bg-elevation-1 bg-elevation-2-hover transition-button hide-popper-arrow w-fit rounded-md hover:cursor-pointer"
      >
        <Dropdown>
          <template #trigger>
            <button class="flex min-h-9 items-center gap-2 px-3 text-sm">
              <PhFunnel class="size-4" aria-hidden="true" />
              <p>{{ sortingOptionText }}</p>
              <ChevronDownIcon class="size-4" />
            </button>
          </template>

          <template #content>
            <DropdownMenuRadioGroup
              v-model="sortingOptionRef"
              class="flex flex-col"
            >
              <DropdownMenuRadioItem
                value="alphabetically"
                class="bg-elevation-2-hover flex w-full cursor-pointer flex-row items-center rounded-md px-4 py-1.5 pl-[25px]"
                @click="sortBoardsAlphabetically()"
              >
                <DropdownMenuItemIndicator class="absolute left-2 w-[25px]">
                  <CheckIcon class="size-4" />
                </DropdownMenuItemIndicator>
                {{ $t("pages.index.sortAlphabetically") }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem
                value="default"
                class="bg-elevation-2-hover flex w-full cursor-pointer flex-row items-center rounded-md px-4 py-1.5 pl-[25px] text-left"
                @click="sortBoardsByCreationDate()"
              >
                <DropdownMenuItemIndicator class="absolute left-2 w-[25px]">
                  <CheckIcon class="size-4" />
                </DropdownMenuItemIndicator>
                {{ $t("pages.index.sortByCreationDate") }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem
                value="edited"
                class="bg-elevation-2-hover flex w-full cursor-pointer flex-row items-center rounded-md px-4 py-1.5 pl-[25px] text-left"
                @click="sortBoardsByEditDate()"
              >
                <DropdownMenuItemIndicator class="absolute left-2 w-[25px]">
                  <CheckIcon class="size-4" />
                </DropdownMenuItemIndicator>
                {{ $t("pages.index.sortByLastEdited") }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator class="bg-elevation-2 m-[5px] h-px" />
            <DropdownMenuCheckboxItem
              v-model:checked="reverseSortOrder"
              class="bg-elevation-2-hover flex w-full cursor-pointer flex-row items-center rounded-md px-4 py-1.5 pl-[25px] text-left"
              @click="reverseCurrentSorting"
            >
              <DropdownMenuItemIndicator class="absolute left-2 w-[25px]">
                <CheckIcon class="size-4" />
              </DropdownMenuItemIndicator>
              {{ $t("pages.index.reversedSortOrder") }}
            </DropdownMenuCheckboxItem>
          </template>
        </Dropdown>
      </div>
    </section>

    <main id="boards">
      <div
        v-if="boards.length === 0 && loading === false"
        class="items-left mt-2 flex w-fit flex-col justify-center rounded-md p-2"
      >
        <h3 class="text-xl font-bold">
          {{ $t("pages.index.noBoardsHeading") }}
        </h3>
        <span>{{ $t("pages.index.createBoardPrompt") }}</span>
        <IconArrow />

        <h3 class="mb-0.5 mt-8 text-xl font-bold">
          {{ $t("pages.index.importDataHeading") }}
        </h3>
        <p class="mb-4">
          {{ $t("pages.index.importDataPrompt") }}
        </p>
        <nuxt-link
          class="bg-elevation-1 bg-elevation-2-hover border-accent cursor-pointer rounded-md border border-dotted p-4 text-center font-semibold"
          to="/import"
        >
          {{ $t("pages.index.importDataButton") }}
        </nuxt-link>

        <div class="flex w-full flex-col items-start">
          <h3 class="mb-4 mt-10 text-xl font-bold">
            {{ $t("pages.index.getUpdatesHeading") }}
          </h3>
          <a
            href="https://discord.gg/AVqHrvxB9C"
            target="_blank"
            class="bg-accent cursor-pointer rounded-md px-6 py-2 text-center font-semibold transition-colors"
            >{{ $t("pages.index.joinDiscordButton") }}</a
          >
        </div>
      </div>

      <div v-else class="mb-8 mt-4">
        <TransitionGroup
          v-if="!loading"
          class="board-preview-grid"
          name="list"
          tag="div"
        >
          <nuxt-link
            v-for="(board, index) in boards"
            :key="board.id"
            :to="'/kanban/' + board.id"
            class="bg-board-preview border-elevation-1 flex min-w-0 flex-col rounded-md border-2 shadow-xl transition-transform hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
          >
            <LazyKanbanBoardPreview
              :board="board"
              :is-simple-preview-mode="boards.length >= 25"
            />
            <div
              class="border-accent flex min-w-0 items-center gap-1 border-t px-1 py-2"
            >
              <div class="flex min-w-0 flex-1 flex-col justify-center px-1" :class="{ 'min-h-12': hasProjectDeadlines }">
                <span class="truncate text-lg font-semibold" :title="board.title">{{ board.title }}</span>
                <time v-if="board.projectDeadline" :datetime="board.projectDeadline"
                  class="text-dim-1 flex items-center gap-1 text-sm">
                  <PhCalendar class="size-4 shrink-0" aria-hidden="true" />
                  <span class="truncate">Due {{ formatProjectDeadline(board.projectDeadline) }}</span>
                </time>
              </div>
              <Dropdown align="end" :side-offset="-10">
                <template #trigger>
                  <button
                    class="bg-elevation-3-hover transition-button rounded-md px-1 py-0.5"
                    @click.prevent
                  >
                    <EllipsisHorizontalIcon class="size-6" />
                  </button>
                </template>

                <template #content>
                  <div class="flex flex-col">
                    <!-- Group 1: Board actions -->
                    <DropdownMenuItem
                      class="bg-elevation-2-hover w-full cursor-pointer rounded-md px-4 py-1.5 pr-6 text-left flex items-center gap-2"
                      @click="renameBoardModal(index)"
                    >
                      <span class="text-dim-2"><PhPencil class="size-5" /></span>
                      <span>{{ $t("pages.kanban.renameBoardAction") }}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      class="bg-elevation-2-hover w-full cursor-pointer rounded-md px-4 py-1.5 pr-6 text-left flex items-center gap-2"
                      @click="duplicateBoard(index)"
                    >
                      <span class="text-dim-2"><PhCopy class="size-5" /></span>
                      <span>{{ $t("pages.kanban.duplicateBoardAction") }}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      class="bg-elevation-2-hover w-full cursor-pointer rounded-md px-4 py-1.5 pr-6 text-left flex items-center gap-2"
                      @click="exportBoardToJson(index)"
                    >
                      <span class="text-dim-2"><PhExport class="size-5" /></span>
                      <span>{{ $t("pages.kanban.exportBoardAction") }}</span>
                    </DropdownMenuItem>
                    <div class="my-1 border-t border-elevation-3"></div>
                    <!-- Group 3: Danger zone -->
                    <DropdownMenuItem
                      class="bg-elevation-2-hover w-full cursor-pointer rounded-md px-4 py-1.5 pr-6 text-left flex items-center gap-2 text-red-500"
                      @click="deleteBoardModal(index)"
                    >
                      <span>
                        <PhTrash class="size-5" />
                      </span>
                      <span>{{ $t("pages.kanban.deleteBoardAction") }}</span>
                    </DropdownMenuItem>
                  </div>
                </template>
              </Dropdown>
            </div>
          </nuxt-link>
        </TransitionGroup>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { PhCalendar, PhMagnifyingGlass, PhSparkle } from "@phosphor-icons/vue";
import type { Board, Column, GitHistorySettings } from "@/types/kanban-types";
import type { Ref } from "vue";

import { useTauriStore } from "@/stores/tauriStore";
import emitter from "@/utils/emitter";
import { generateUniqueID } from "@/utils/idGenerator.js";
import { ChevronDownIcon } from "@heroicons/vue/24/outline";
import { CheckIcon, EllipsisHorizontalIcon } from "@heroicons/vue/24/solid";
import { PhFunnel, PhPushPin, PhTrash, PhExport, PhCopy, PhPencil } from "@phosphor-icons/vue";
import { useI18n } from "vue-i18n";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";

const store = useTauriStore().store;
const boards: Ref<Array<Board>> = ref([]);

const loading = ref(true);
const editSortWarning = ref(false);
const renameBoardModalVisible = ref(false);
const deleteBoardModalVisible = ref(false);
const changelogModalVisible = ref(false);

const sortingOptionRef = ref("");
const reverseSortOrder = ref(false);
const sortingOptionText = ref("Sort by creation date");

const boardToBeDeletedIndex = ref(-1);
const { t, locale } = useI18n();
const hasProjectDeadlines = computed(() => boards.value.some((board) => board.projectDeadline));
const deadlineFormat = computed(() => new Intl.DateTimeFormat(locale.value, {
  dateStyle: "medium",
  timeZone: "UTC",
}));
function formatProjectDeadline(date: string) {
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isNaN(parsed.getTime()) ? date : deadlineFormat.value.format(parsed);
}

const handleCreateBoard = ({ columns, title, gitHistory, mapEnabled }: { columns?: Column[]; title: string; gitHistory?: GitHistorySettings; mapEnabled?: boolean }) => createNewBoard(title, columns, gitHistory, mapEnabled);

onMounted(async () => {
  emitter.on("createBoard", handleCreateBoard);

  emitter.on("openChangelogModal", () => (changelogModalVisible.value = true));

  emitter.emit("hideSidebarBackArrow");

  boards.value = (await store.get("boards")) || [];

  await setSorting();

  loading.value = false;
});

onBeforeUnmount(() => {
  emitter.off("createBoard", handleCreateBoard);
  // Make sure we properly remove our event listeners
  emitter.off("openChangelogModal");
});

const setSorting = async () => {
  const sortingOption = await store.get("boardSortingOption");
  if (sortingOption == null) {
    await store.set("boardSortingOption", "default");
  }

  let savedSortPreference = await store.get("reverseSorting");
  if (savedSortPreference == null) {
    savedSortPreference = "false";
  }
  savedSortPreference = Boolean(savedSortPreference as string).valueOf();

  sortingOptionRef.value = (sortingOption as string) || "default";
  reverseSortOrder.value = savedSortPreference as boolean;

  switch (sortingOption) {
    case "alphabetically":
      sortBoardsAlphabetically();
      break;

    case "edited":
      sortBoardsByEditDate();
      break;

    default:
      if (reverseSortOrder.value) {
        boards.value.reverse();
      }
      break;
  }
};

const reverseCurrentSorting = async () => {
  let savedSortPreference = await store.get("reverseSorting");
  if (savedSortPreference == null) {
    savedSortPreference = "false";
  }
  savedSortPreference = Boolean(savedSortPreference as string).valueOf();

  reverseSortOrder.value = !savedSortPreference;
  await store.set("reverseSorting", !savedSortPreference);

  boards.value.reverse();
};

const createNewBoard = async (title: string, columns?: Column[], gitHistory?: GitHistorySettings, mapEnabled?: boolean) => {
  const exampleColumns = [
    {
      cards: [
        {
          description: "",
          name: "Eat something tasty",
        },
        {
          description: "This is an extended description for an example task",
          name: "Do some important task",
        },
      ],
      id: generateUniqueID(),
      title: "Todo",
    },
    {
      cards: [{ description: "", name: "Doing something cool" }],
      id: generateUniqueID(),
      title: "Doing",
    },
    {
      cards: [],
      id: generateUniqueID(),
      title: "Done",
    },
  ];

  const board: Board = {
    columns: columns || exampleColumns,
    id: generateUniqueID(),
    lastEdited: new Date(),
    title: title,
    ...(gitHistory ? { gitHistory } : {}),
    ...(mapEnabled ? { mapEnabled } : {}),
  };

  boards.value = [...boards.value, board];
  await store.set("boards", boards.value);
  if (gitHistory?.openByDefault) {
    await store.save();
    await navigateTo(`/kanban/${board.id}`);
    return;
  }
  await setSorting();
};

const renameBoardModal = (index: number) => {
  const selectedBoard = boards.value[index];
  if (selectedBoard == null) {
    return console.error("Could not find board with index: ", index);
  }

  emitter.emit("openBoardRenameModal", { board: selectedBoard, index: index });
  renameBoardModalVisible.value = true;
};

const renameBoard = async (index: number, name: string) => {
  if (boards.value[index] == null) {
    return console.error("Could not find board with index: ", index);
  }

  boards.value[index].title = name;
  boards.value[index].lastEdited = new Date();
  store.set("boards", boards.value);

  // update board name in pinned bar
  emitter.emit("updateBoardPin", boards.value[index]);

  await setSorting();
};

const deleteBoardModal = (index: number | undefined) => {
  if (index == undefined)
    return console.error("Undefined board to delete, this should not happen!");

  boardToBeDeletedIndex.value = index;

  const selectedBoard = boards.value[index];
  if (selectedBoard == null) {
    return console.error("Could not find board with index: ", index);
  }

  emitter.emit("openBoardDeleteModal", {
    description: t("pages.index.deleteActionConfirmationText", {
      boardName: selectedBoard.title,
    }),
    index: index,
  });
  deleteBoardModalVisible.value = true;
};

const deleteBoard = async (boardIndex: number | undefined) => {
  if (!deleteBoardModalVisible.value) return;
  if (boardIndex === -1 || boardIndex == undefined) return;

  const deletedBoard = boards.value.splice(boardIndex, 1);
  store.set("boards", boards.value);

  deletedBoard.forEach((board) => emitter.emit("boardDeletion", board));
};

const duplicateBoard = async (boardIndex: number | undefined) => {
  if (boardIndex === -1 || boardIndex == undefined) return;

  const boardToDuplicate = boards.value[boardIndex];
  if (!boardToDuplicate) return;

  const duplicatedBoard = { ...boardToDuplicate, id: generateUniqueID() };
  duplicatedBoard.title = `${duplicatedBoard.title} (Copy)`;
  boards.value.splice(boardIndex + 1, 0, duplicatedBoard);
  store.set("boards", boards.value);
};

const exportBoardToJson = async (index: number | undefined) => {
  if (index === -1 || index == undefined) return;

  const boardToExport = boards.value[index];
  if (!boardToExport) return;

  const filePath = await save({
    defaultPath: `./${new Date().toISOString().slice(0, 10)}_brewlane_board_${boardToExport.id}_export.json`,
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    title: "Select file to export data to",
  });

  const fileContents = JSON.stringify(boardToExport, null, 2);

  if (filePath == null) return;
  await writeTextFile(filePath, fileContents);
};

const sortBoardsAlphabetically = () => {
  editSortWarning.value = false;

  boards.value.sort((a, b) => {
    return a.title.localeCompare(b.title);
  });

  if (reverseSortOrder.value) {
    boards.value.reverse();
  }

  store.set("boardSortingOption", "alphabetically");
  sortingOptionText.value = t("pages.index.sortAlphabetically");
};

const sortBoardsByCreationDate = async () => {
  editSortWarning.value = false;

  boards.value = (await store.get("boards")) || [];
  if (reverseSortOrder.value) {
    boards.value.reverse();
  }

  store.set("boardSortingOption", "default");
  sortingOptionText.value = t("pages.index.sortByCreationDate");
};

const sortBoardsByEditDate = () => {
  boards.value.sort((a, b) => {
    if (!a.lastEdited || !b.lastEdited) {
      editSortWarning.value = true;
      return -1;
    }

    return new Date(b.lastEdited).getTime() - new Date(a.lastEdited).getTime();
  });

  if (reverseSortOrder.value) {
    boards.value.reverse();
  }

  store.set("boardSortingOption", "edited");
  sortingOptionText.value = t("pages.index.sortByLastEdited");
};
</script>

<style scoped>
/* Hallmark · component: board tile grid · theme: Kanri · v2.0.0 */
/* Critique: Keep preview width and title height independent of board contents. */
.board-preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 14.5rem), 1fr));
  gap: 1.5rem;
}

.list-move,
.list-leave-active {
  transition: transform 0.5s ease, opacity 0.5s ease;
}

.list-leave-to {
  opacity: 0;
  transform: translateX(30px);
}

.list-leave-active {
  position: absolute;
}

@media (prefers-reduced-motion: reduce) {
  .list-move,
  .list-leave-active { transition: none; }
}

.bg-board-preview {
  background: radial-gradient(
    circle at bottom left,
    var(--elevation-1) 30%,
    transparent
  );
}
</style>
