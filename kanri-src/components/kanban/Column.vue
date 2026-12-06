<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>, PwshLab, jynxbt, tareqdayya -->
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
  <div
    ref="columnDOMElement"
    :class="[
      'kanban-column bg-elevation-1 max-h-column flex flex-col rounded-lg p-2',
      collapsed ? 'w-48' : columnSizeClass,
      columnSpacingClass,
    ]"
  >
    <div
      id="board-title"
      :class="[
        'flex flex-row items-start justify-between gap-4',
        titleTextClassZoom,
      ]"
    >
      <div v-if="!titleEditing" class="flex flex-row items-center gap-1.5">
        <h1
          class="stop-text-overflow ml-1 font-bold"
          @click="enableTitleEditing()"
        >
          {{ boardTitle }}
        </h1>
        <span
          v-if="cardCountDisplayEnabled || collapsed"
          :class="['bg-elevation-2 rounded-2xl px-2 py-0.5', badgeSizeClass]"
          >{{
            filteredCards.filter((card) => card.name !== "---").length
          }}</span
        >
      </div>

      <input
        v-if="titleEditing"
        ref="titleInput"
        v-model="titleNew"
        v-focus
        :class="[
          'bg-elevation-2 border-accent text-no-overflow mr-2 w-full rounded-sm border-2 border-dotted px-2 outline-none',
          inputSizeClass,
        ]"
        maxlength="1000"
        type="text"
        @blur="updateColumnTitle"
        @keypress.enter="
          updateColumnTitle();
          emitter.emit('columnActionDone');
        "
      />

      <div class="flex flex-row items-center gap-2">
        <button
          type="button"
          class="nodrag bg-elevation-2-hover rounded px-1 text-sm"
          :aria-expanded="!collapsed"
          :aria-label="collapsed ? 'Expand list' : 'Collapse list'"
          @click="toggleCollapsed"
        >
          {{ collapsed ? "+" : "−" }}
        </button>
        <Dropdown align="end">
          <template #trigger>
            <span
              class="nodrag bg-elevation-2-hover rounded px-1 text-sm"
              aria-label="List actions"
              >⋯</span
            >
          </template>
          <template #content>
            <DropdownMenuRadioGroup v-model="listSort">
              <DropdownMenuRadioItem
                v-for="sort in sortOptions"
                :key="sort.value"
                :value="sort.value"
                class="text-normal block cursor-pointer rounded px-2 py-1 text-sm outline-none data-[highlighted]:bg-elevation-3"
              >
                {{ listSort === sort.value ? "✓ " : "" }}{{ sort.label }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuItem
              class="text-normal block cursor-pointer rounded px-2 py-1 text-sm outline-none data-[highlighted]:bg-elevation-3"
              @select="emit('archiveColumn', id)"
            >
              Archive list
            </DropdownMenuItem>
          </template>
        </Dropdown>
        <Tooltip v-if="addToTopButtonShown && !collapsed" direction="top">
          <template #trigger>
            <PlusIcon
              :class="[
                'text-dim-4 text-accent-hover cursor-pointe mt-1.5 shrink-0 grow-0',
                iconSizeClass,
              ]"
              @click="enableCardAddMode(true)"
            />
          </template>

          <template #content>{{
            $t("components.kanban.column.addCardTop")
          }}</template>
        </Tooltip>

        <ClickCounter
          @double-click="$emit('removeColumnNoConfirmation', id)"
          @single-click="$emit('removeColumn', id)"
        >
          <XMarkIcon
            :class="[
              'text-dim-4 text-accent-hover mt-1.5 shrink-0 grow-0 cursor-pointer',
              iconSizeClass,
            ]"
          />
        </ClickCounter>
      </div>
    </div>

    <Container
      v-if="!collapsed"
      :get-child-payload="getChildPayload"
      :class="[
        'max-h-65vh custom-scrollbar mt-2 overflow-y-auto rounded-sm',
        containerSpacingClass,
      ]"
      drag-class="kanri-card-pickup cursor-grabbing"
      :animation-duration="cardMotionEnabled ? 125 : 0"
      :drop-placeholder="cardDropPlaceholder"
      drag-handle-selector=".kanbancard-drag"
      group-name="cards"
      orientation="vertical"
      :get-ghost-parent="getGhostParent"
      :should-accept-drop="() => !cardFilterActive && listSort === 'manual'"
      @drop="onDrop"
    >
      <Draggable
        v-for="(card, index) in filteredCards"
        :key="card.id"
        :class="[
          draggingEnabled && !cardFilterActive && listSort === 'manual'
            ? 'kanbancard-drag'
            : 'nomoredragging',
          cardSpacingClass,
        ]"
        :index="index"
        :data-kanri-card-id="card.id"
      >
        <KanbanCard
          :card="card"
          :agent-name="agentName"
          :index="index"
          :zoom-level="zoomLevel"
          @disable-dragging="disableDragging"
          @enable-dragging="enableDragging"
          @open-edit-card-modal="openEditCardModal"
          @remove-card="removeCard"
          @remove-card-with-confirmation="removeCardWithConfirmation"
          @set-card-title="setCardTitle"
          @duplicate-card="duplicateCard"
        />
      </Draggable>
    </Container>

    <div
      v-if="cardAddMode"
      :class="['mt-2 flex flex-col', addCardFormSpacingClass]"
    >
      <textarea
        id="newCardInput"
        ref="newCardInput"
        v-model="newCardName"
        v-focus
        v-resizable
        :class="[
          'bg-elevation-2 border-accent-focus mb-2 overflow-hidden rounded-sm p-1 border border-transparent focus:border-dotted',
          textAreaSizeClass,
        ]"
        maxlength="5000"
        :placeholder="$t('components.kanban.column.addCardPlaceholder')"
        type="text"
        @keypress.enter="
          addCard();
          emitter.emit('columnActionDone');
        "
      />
      <div class="flex w-full flex-row justify-start gap-2">
        <button
          id="submitButton"
          :class="[
            'text-buttons transition-button bg-accent rounded-md px-2 py-1',
            buttonSizeClass,
          ]"
          @click="
            addCard();
            emitter.emit('columnActionDone');
          "
        >
          {{ $t("general.addAction") }}
        </button>
        <button
          :class="[
            'bg-elevation-3-hover transition-button rounded-md px-2 py-1',
            buttonSizeClass,
          ]"
          @click="
            cardAddMode = !cardAddMode;
            cardAddModeAddToTopOfColumn = false;
            newCardName = '';
            draggingEnabled = true;
            emit('enableDragging');
            emitter.emit('columnActionDone');
          "
        >
          {{ $t("general.cancelAction") }}
        </button>
      </div>
    </div>

    <div
      v-if="!cardAddMode && !collapsed"
      :class="[
        'text-dim-1 bg-elevation-3-hover mt-2 flex cursor-pointer flex-row items-center gap-1 rounded-md py-1 font-medium',
        addCardButtonSpacingClass,
      ]"
      @click="enableCardAddMode()"
    >
      <PlusIcon :class="['p-0.5', addCardIconSizeClass]" />
      <h2 class="min-w-0 break-words" :class="addCardTextSizeClass">
        {{ $t("components.kanban.column.addCard") }}
      </h2>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Card, Column } from "@/types/kanban-types";
import {
  cardDueAt,
  filterBoardCards,
  type BoardFilter,
} from "@/utils/boardCards";
import type { Ref } from "vue";
import { recordCardActivity } from "@/utils/cardFeatures";

import { applyDrag } from "@/utils/drag-n-drop";
import emitter from "@/utils/emitter";
import { PlusIcon, XMarkIcon } from "@heroicons/vue/24/solid";
//@ts-expect-error, sadly this library does not have ts typings
import { Container, Draggable } from "vue3-smooth-dnd";
import { useI18n } from "vue-i18n";

const props = defineProps<{
  cardsList: Array<Card>;
  agentName?: string;
  colIndex: number;
  id: string;
  title: string;
  zoomLevel: number;
  addToTopButtonShown?: boolean;
  cardCountDisplayEnabled?: boolean;
  cardSearchQuery?: string;
  boardFilter?: BoardFilter;
  boardTime?: number;
}>();

const emit = defineEmits<{
  (e: "disableDragging"): void;
  (e: "enableDragging"): void;
  (e: "openEditCardModal", columnId: string, el: Card): void;
  (
    e: "removeCardWithConfirmation",
    columnId: string,
    cardId: string | undefined,
    cardRef: Ref<HTMLDivElement | null>
  ): void;
  (e: "removeColumn", columnId: string): void;
  (e: "archiveColumn", columnId: string): void;
  (e: "removeColumnNoConfirmation", columnId: string): void;
  (e: "setColumnEditIndex", columnId: number, eventType: string): void;
  (e: "updateStorage", column: Column): void;
  (e: "cardArrived", columnId: string, point: { x: number; y: number }, cardId?: string): void;

}>();

const { t } = useI18n();

const titleInput: Ref<HTMLInputElement | null> = ref(null);
const newCardInput: Ref<HTMLInputElement | null> = ref(null);

const cards = ref<Card[]>(props.cardsList);
watch(
  () => props.cardsList,
  (updated) => {
    cards.value = updated;
  }
);
const collapsed = ref(false);
const listSort = ref<"manual" | "name" | "due" | "priority">("manual");
const priorityOrder = { low: 1, normal: 2, high: 3, urgent: 4 };
const dueSortValue = (card: Card) => {
  const due = cardDueAt(card);
  return Number.isFinite(due) ? due : Number.MAX_SAFE_INTEGER;
};
const newCardName = ref("");
const cardAddMode = ref(false);
const cardAddModeAddToTopOfColumn = ref(false);

const titleNew = ref(props.title);
const titleEditing = ref(false);

const draggingEnabled = ref(true);

const boardTitle = ref(props.title);

const columnDOMElement = ref<HTMLDivElement | null>(null);
const settings = useSettingsStore();
const reducedMotion = usePreferredReducedMotion();
const cardMotionEnabled = computed(
  () => settings.animationsEnabled && reducedMotion.value !== "reduce"
);
const cardDropPlaceholder = {
  className: "kanri-card-drop-slot",
  showOnTop: true,
};

const animateCardArrival = async (cardId?: string) => {
  if (!cardId || !cardMotionEnabled.value) return;
  await nextTick();
  if (!cardMotionEnabled.value) return;
  const card = columnDOMElement.value?.querySelector(
    `[data-kanri-card-id="${CSS.escape(cardId)}"] > .kanban-card:not(.separator-card)`
  );
  card?.animate(
    [
      { transform: "translateY(3px) scale(0.975)", opacity: 0.78 },
      { transform: "translateY(-1px) scale(1.008)", opacity: 1, offset: 0.62 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 170, easing: "cubic-bezier(0.2, 0.75, 0.25, 1)" }
  );
};

function announceArrival(cardId?: string) {
  void nextTick(() => {
    const column = columnDOMElement.value;
    if (!column) return;
    const card = cardId
      ? column.querySelector(`[data-kanri-card-id="${CSS.escape(cardId)}"] > .kanban-card`)
      : null;
    const bounds = (card ?? column).getBoundingClientRect();
    emit("cardArrived", props.id, {
      x: bounds.left + bounds.width / 2,
      y: bounds.top + Math.min(bounds.height / 2, 70),
    }, cardId);
  });
}

onMounted(() => {
  document.addEventListener("keydown", keyDownListener);

  emitter.on("enableColumnTitleEditing", (columnID) => {
    if (columnID === props.id) {
      enableTitleEditing();
    }
  });

  emitter.on("enableColumnCardAddMode", (columnID) => {
    if (columnID === props.id) {
      enableCardAddMode();
    } else {
      cardAddMode.value = false;
      newCardName.value = "";
      draggingEnabled.value = true;
    }
  });

  emitter.on("resetColumnInputs", () => {
    cardAddMode.value = false;
    newCardName.value = "";
    titleEditing.value = false;
  });

  emitter.on("columnDraggingOn", () => {
    enableDragging();
  });

  emitter.on("columnDraggingOff", () => {
    disableDragging();
  });

  /**
   * Enforce adding IDs to all cards
   * TODO: Potentially remove later on in a version with breaking change to make ID non-optional
   */
  if (cards.value.length > 0) {
    cards.value.forEach((card) => {
      if (!card.id) {
        card.id = generateUniqueID();
        updateStorage();
      }
    });
  }
});

// enhanced scaling classes based on zoom level
const titleTextClassZoom = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "text-md";
    case 0:
      return "text-lg";
    case 1:
      return "text-xl";
    case 2:
      return "text-2xl";
    default:
      return "";
  }
});

const columnSizeClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "w-48";
    case 0:
      return "w-64";
    case 1:
      return "w-96";
    case 2:
      return "w-[560px]";
    default:
      return "";
  }
});

// new scaled classes for other elements
const badgeSizeClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "text-xs";
    case 0:
      return "text-xs";
    case 1:
      return "text-sm";
    case 2:
      return "text-base";
    default:
      return "text-xs";
  }
});

const inputSizeClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "text-sm py-0.5";
    case 0:
      return "text-base py-1";
    case 1:
      return "text-lg py-1.5";
    case 2:
      return "text-xl py-2";
    default:
      return "text-base py-1";
  }
});

const iconSizeClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "size-4";
    case 0:
      return "size-4";
    case 1:
      return "size-5";
    case 2:
      return "size-6";
    default:
      return "size-4";
  }
});

const columnSpacingClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "p-1.5";
    case 0:
      return "p-2";
    case 1:
      return "p-3";
    case 2:
      return "p-4";
    default:
      return "p-2";
  }
});

const containerSpacingClass = computed(() => {
  if (cards.value.length === 0) {
    return "p-6";
  }

  switch (props.zoomLevel) {
    case -1:
      return "mt-1.5";
    case 0:
      return "mt-2";
    case 1:
      return "mt-3";
    case 2:
      return "mt-4";
    default:
      return "mt-2";
  }
});

const cardSpacingClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "mb-1.5";
    case 0:
      return "mb-2";
    case 1:
      return "mb-3";
    case 2:
      return "mb-4";
    default:
      return "mb-2";
  }
});

const textAreaSizeClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "h-10 text-sm";
    case 0:
      return "h-12 text-base";
    case 1:
      return "h-16 text-lg";
    case 2:
      return "h-20 text-xl";
    default:
      return "h-12 text-base";
  }
});

const buttonSizeClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "text-sm px-1.5 py-0.5";
    case 0:
      return "text-base px-2 py-1";
    case 1:
      return "text-lg px-3 py-1.5";
    case 2:
      return "text-xl px-4 py-2";
    default:
      return "text-base px-2 py-1";
  }
});

const addCardFormSpacingClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "mt-1.5";
    case 0:
      return "mt-2";
    case 1:
      return "mt-3";
    case 2:
      return "mt-4";
    default:
      return "mt-2";
  }
});

const addCardButtonSpacingClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "mt-1.5 py-0.5";
    case 0:
      return "mt-2 py-1";
    case 1:
      return "mt-3 py-1.5";
    case 2:
      return "mt-4 py-2";
    default:
      return "mt-2 py-1";
  }
});

const addCardIconSizeClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "size-4";
    case 0:
      return "size-6";
    case 1:
      return "size-8";
    case 2:
      return "size-10";
    default:
      return "size-6";
  }
});

const addCardTextSizeClass = computed(() => {
  switch (props.zoomLevel) {
    case -1:
      return "text-sm";
    case 0:
      return "text-base";
    case 1:
      return "text-lg";
    case 2:
      return "text-xl";
    default:
      return "text-base";
  }
});

const cardFilterActive = computed(() =>
  Boolean(
    props.cardSearchQuery?.trim() ||
      (props.boardFilter && props.boardFilter !== "all")
  )
);
const sortOptions = [
  { value: "manual", label: "Manual order" },
  { value: "name", label: "Sort by name" },
  { value: "due", label: "Sort by deadline" },
  { value: "priority", label: "Sort by priority" },
];
const filteredCards = computed(() => {
  const matched = filterBoardCards(
    cards.value,
    props.cardSearchQuery,
    props.boardFilter,
    props.boardTime
  );
  if (listSort.value === "name")
    return [...matched].sort((a, b) => a.name.localeCompare(b.name));
  if (listSort.value === "due")
    return [...matched].sort((a, b) => dueSortValue(a) - dueSortValue(b));
  if (listSort.value === "priority")
    return [...matched].sort(
      (a, b) =>
        (b.priority ? priorityOrder[b.priority] : 0) -
        (a.priority ? priorityOrder[a.priority] : 0)
    );
  return matched;
});

function toggleCollapsed() {
  collapsed.value = !collapsed.value;
  if (collapsed.value) {
    titleEditing.value = false;
    cardAddMode.value = false;
    enableDragging();
  }
}

onBeforeUnmount(() => {
  document.removeEventListener("keydown", keyDownListener);

  emitter.off("enableColumnTitleEditing");
  emitter.off("enableColumnCardAddMode");
  emitter.off("resetColumnInputs");
  emitter.off("columnDraggingOn");
  emitter.off("columnDraggingOff");
});

const keyDownListener = (e: { key: string }) => {
  if (e.key === "Escape") {
    cardAddMode.value = false;
    newCardName.value = "";
    titleEditing.value = false;

    emitter.emit("columnActionDone");
  }
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const onDrop = (dropResult: any) => {
  if (cardFilterActive.value || listSort.value !== "manual" || dropResult.removedIndex === dropResult.addedIndex) return;
  const active = cards.value.filter((card) => !card.archivedAt);
  const enteredList =
    dropResult.removedIndex === null && dropResult.addedIndex !== null &&
    dropResult.payload && dropResult.payload.name !== "---";
  if (enteredList) {
    recordCardActivity(dropResult.payload, "moved", boardTitle.value);
  }
  cards.value = [
    ...applyDrag(active, dropResult),
    ...cards.value.filter((card) => card.archivedAt),
  ];
  updateStorage();
  if (enteredList) announceArrival(dropResult.payload.id);
  if (dropResult.addedIndex !== null && dropResult.addedIndex !== dropResult.removedIndex) {
    void animateCardArrival(dropResult.payload?.id);
  }
};

const getChildPayload = (index: number) => {
  return filteredCards.value[index];
};

const enableDragging = () => {
  draggingEnabled.value = true;
  emit("enableDragging");
};

const disableDragging = () => {
  draggingEnabled.value = false;
  emit("disableDragging");
};

const enableTitleEditing = () => {
  emit("setColumnEditIndex", props.colIndex, "title-edit");
  disableDragging();

  titleEditing.value = true;
  titleNew.value = boardTitle.value;
};

const enableCardAddMode = (addToTopOfColumn?: boolean) => {
  collapsed.value = false;
  emit("setColumnEditIndex", props.colIndex, "card-add");
  disableDragging();

  newCardName.value = "";
  cardAddMode.value = true;
  cardAddModeAddToTopOfColumn.value = addToTopOfColumn || false;
};

const updateColumnTitle = () => {
  enableDragging();

  if (titleNew.value == null || !/\S/.test(titleNew.value)) {
    titleNew.value = "";
    titleEditing.value = false;
    return;
  }

  boardTitle.value = titleNew.value;
  titleNew.value = "";

  titleEditing.value = false;
  updateStorage();
};

const newCardColors = [
  "#DBEAFE",
  "#BBF7D0",
  "#EDE9FE",
  "#FEF3C7",
  "#FCE7F3",
  "#FFEDD5",
];

const addCard = () => {
  enableDragging();

  if (newCardName.value == null || !/\S/.test(newCardName.value)) return;

  const addToTop = cardAddModeAddToTopOfColumn.value;
  const adjacentCard = addToTop ? cards.value[0] : cards.value.at(-1);
  const adjacentColorIndex = newCardColors.findIndex(
    (color) => color === adjacentCard?.color
  );
  const newCard = {
    id: generateUniqueID(),
    name: newCardName.value,
    color:
      newCardName.value === "---"
        ? undefined
        : newCardColors[(adjacentColorIndex + 1) % newCardColors.length],
  };

  if (newCard.name !== "---") recordCardActivity(newCard, "created");
  if (addToTop) {
    cards.value = [newCard, ...cards.value];
  } else {
    cards.value[cards.value.length] = newCard;
    scrollCardIntoView();
  }

  newCardName.value = "";
  cardAddMode.value = false;
  cardAddModeAddToTopOfColumn.value = false;
  void animateCardArrival(newCard.id);
  updateStorage();
};

const duplicateCard = (cardId: string | undefined) => {
  if (!cardId) return;
  const index = cards.value.findIndex((card) => card.id === cardId);
  if (index === -1) return;

  const original = cards.value[index];
  const cardDuplicate: Card = JSON.parse(JSON.stringify(original));
  cardDuplicate.id = generateUniqueID();
  cardDuplicate.name = `${original.name} - ${t("general.copyNoun")}`;
  cardDuplicate.activity = undefined;
  cardDuplicate.remindedFor = undefined;
  cardDuplicate.repeat = undefined;
  recordCardActivity(cardDuplicate, "duplicated", original.name);
  cards.value.splice(index + 1, 0, cardDuplicate);

  updateStorage();
};

const scrollCardIntoView = () => {
  // only get elements that are inside this column
  if (!columnDOMElement.value) return;
  const cards = columnDOMElement.value.getElementsByClassName("kanban-card");

  if (!cards || cards.length === 0) return;

  cards[cards.length - 1].scrollIntoView({ behavior: "smooth" });
};

const removeCardWithConfirmation = (
  cardId: string | undefined,
  cardRef: Ref<HTMLDivElement | null>
) => {
  emit("removeCardWithConfirmation", props.id, cardId, cardRef);
};

const removeCard = (id: string | undefined) => {
  const index = cards.value.findIndex((card) => card.id === id);

  if (index !== -1) {
    cards.value.splice(index, 1);
    updateStorage();
  }
};

const setCardTitle = (cardId: string | undefined, name: string) => {
  if (!cardId) return;

  const card = cards.value.find((entry) => entry.id === cardId);
  if (!card || card.name === name) return;
  recordCardActivity(card, "title", `${card.name} → ${name}`);
  card.name = name;

  updateStorage();
};

const openEditCardModal = (el: Card) => {
  disableDragging();

  emit("openEditCardModal", props.id, el);
};

const updateStorage = () => {
  const column = {
    cards: cards.value,
    id: props.id,
    title: boardTitle.value,
  };

  emit("updateStorage", column);
};

const getGhostParent = () => {
  return document.getElementById("kanban-cols-container");
};
</script>

<style scoped>
.max-h-column {
  max-height: calc(90vh - 100px);
}

.stop-text-overflow {
  /* These are technically the same, but use both */
  overflow-wrap: break-word;
  word-wrap: break-word;

  -ms-word-break: break-all;
  /* This is the dangerous one in WebKit, as it breaks things wherever */
  word-break: break-all;
  /* Instead use this non-standard one: */
  word-break: break-word;

  /* Adds a hyphen where the word breaks, if supported (No Blink) */
  -ms-hyphens: auto;
  -moz-hyphens: auto;
  -webkit-hyphens: auto;
  hyphens: auto;
}
</style>
