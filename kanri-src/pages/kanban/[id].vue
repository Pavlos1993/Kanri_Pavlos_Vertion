<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>, PwshLab, tareqdayya -->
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
  <div>
    <ModalCustomBackground
      v-if="bgImageLoaded"
      v-show="showCustomBgModal"
      :background="bgCustom"
      :bg-blur-prop="bgBlur"
      :bg-brightness-prop="bgBrightness"
      @closeModal="showCustomBgModal = false"
      @resetBackground="resetBackground"
      @setBackground="setBackgroundImage"
      @setBlur="setBlur"
      @setBrightness="setBrightness"
    />
    <ModalCardTags
      v-show="editTagModalVisible"
      :tags="board.globalTags || []"
      @closeModal="editTagModalVisible = false"
      @setTagColor="setTagColor"
      @removeTag="removeTag"
      @updateTagName="updateTagName"
    />
    <ModalEditCard
      v-show="editCardModalVisible"
      :card="currentlyActiveCardInfo.card"
      :active="editCardModalVisible"
      :column-id="currentlyActiveCardInfo.columnId"
      :global-tags="board.globalTags || []"
      :boards="boards"
      :agent-name="board.agentName || 'ChatGPT'"
      :board-id="board.id"
      :map-enabled="Boolean(board.mapEnabled)"
      :places="currentCardPlaces"
      :map-routes="board.mapRoutes ?? []"
      :trello-members="board.trelloMembers"
      :trello-viewer-id="board.trelloViewerId"
      :relationship-index="cardIndex"
      :show-card-links="showCardLinks"
      :relationship-blocked="blockedIds.has(currentlyActiveCardInfo.card?.id ?? '')"
      :link-card="linkCurrentCard"
      :create-subcard="createSubcard"
      :workflow-buttons="board.cardWorkflowButtons ?? []"
      :run-workflow-button="runCardWorkflow"
      @openRelatedCard="openRelatedCard"
      :fields="(board.customFields || []).filter((field) => !field.hidden)"
      @archiveCard="archiveCard"
      @saveTemplate="saveTemplate"
      @setCardDetails="setCardDetails"
      @pinCardPlace="pinCardPlace"
      @showCardPlace="showBoardPlace"
      @closeModal="closeEditCardModal"
      @setCardColor="setCardColor"
      @setCardDescription="setCardDescription"
      @setCardTasks="setCardTasks"
      @setChecklists="setChecklists"
      @convertTask="convertTaskToCard"
      @moveCard="moveOpenCard"
      @assignCard="assignCard"
      @assign-team="(columnId, cardId, ids) => mutateCardData(columnId, cardId, (card) => {
        card.trelloMemberIds = ids;
      }, 'assignment')"
      @commentCard="commentCard"
      @edit-synced-comment="editSyncedComment"
      @setCardTitle="setCardTitle"
      @setCardPlanning="setCardPlanning"
      @setCardDueDate="setCardDueDate"
      @setCardTags="setCardTags"
      @addGlobalTag="addGlobalTag"
      @openTagEdit="editTagModalVisible = true"
    />
    <dialog
      ref="projectDeadlineDialog"
      aria-labelledby="project-deadline-heading"
      class="bg-elevation-1 text-normal mx-auto my-auto w-[calc(100%_-_2rem)] max-w-[26rem] rounded-lg border p-5 shadow-xl backdrop:bg-black/50"
      @keydown.stop
      @cancel="deadlineSaving && $event.preventDefault()"
    >
      <form class="flex flex-col gap-4" @submit.prevent="saveProjectDeadline(deadlineDraft || undefined)">
        <h2 id="project-deadline-heading" class="text-xl font-semibold">Project deadline</h2>
        <label class="flex flex-col gap-1">
          <span>Due date</span>
          <input v-model="deadlineDraft" type="date" min="0001-01-01" max="9999-12-31"
            class="bg-elevation-2 border-elevation-3 rounded-md border p-2" :disabled="deadlineSaving" autofocus />
        </label>
        <p v-if="deadlineError" role="alert" class="text-sm">{{ deadlineError }}</p>
        <div class="flex flex-wrap justify-end gap-2">
          <button v-if="board.projectDeadline" type="button" class="bg-elevation-2 mr-auto rounded-md px-3 py-2"
            :disabled="deadlineSaving" @click="saveProjectDeadline()">Remove deadline</button>
          <button type="button" class="bg-elevation-2 rounded-md px-3 py-2" :disabled="deadlineSaving"
            @click="projectDeadlineDialog?.close()">Cancel</button>
          <button type="submit" class="bg-accent text-buttons rounded-md px-3 py-2" :disabled="deadlineSaving">Save</button>
        </div>
      </form>
    </dialog>
    <ModalRenameBoard
      v-show="renameBoardModalVisible"
      @closeModal="renameBoardModalVisible = false"
      @renameBoard="renameBoard"
    />
    <ModalConfirmation
      v-show="deleteBoardModalVisible"
      close-button-text="Cancel"
      confirm-button-text="Delete"
      description="Are you sure you want to delete the board? This action is irreverisble."
      :title="$t('pages.kanban.deleteBoardAction') + '?'"
      @closeModal="deleteBoardModalVisible = false"
      @confirmAction="deleteBoard"
    />
    <ModalConfirmation
      v-show="removeColumnModalVisible"
      close-button-text="Cancel"
      confirm-button-text="Delete"
      description="Are you sure you want to delete this column? This action is irreverisble."
      :title="$t('components.kanban.column.deleteColumnAction') + '?'"
      @closeModal="columnRemoveDialog.cancel()"
      @confirmAction="columnRemoveDialog.confirm(true)"
    />
    <ModalConfirmation
      v-show="archiveCardModalVisible"
      :close-button-text="$t('general.cancelAction')"
      :confirm-button-text="$t('components.kanban.card.archiveCardAction')"
      :title="$t('components.kanban.card.archiveCardAction')"
      @closeModal="cardArchiveDialog.cancel()"
      @confirmAction="cardArchiveDialog.confirm(true)"
    />

    <div v-if="undoStatus" class="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border border-elevation-3 bg-elevation-1 px-4 py-2 text-sm text-normal shadow-lg">
      <span role="status">{{ undoStatus }}</span>
      <button v-if="undoLabel && undoStatus === undoLabel" type="button" class="rounded-md bg-elevation-2 px-2 py-1 font-semibold" @click="applyBoardUndo()">Undo</button>
    </div>
    <div :inert="editCardModalVisible" :style="boardHeaderStyle" :class="{ 'kanri-structured-workspace': usesStructuredWorkspace }">
      <header ref="boardToolbar" class="kanri-board-toolbar z-50 rounded-xl"
        :class="usesStructuredWorkspace ? 'relative shrink-0' : 'absolute left-20 right-4 top-3'">
        <div class="kanri-board-heading">
          <h1
            v-if="!boardTitleEditing"
            class="kanri-board-title truncate rounded-md bg-transparent text-xl font-semibold tracking-tight"
            :title="board.title"
            data-board-focus-return
            tabindex="-1"
            @click="enableBoardTitleEditing()"
          >
            {{ board.title }}
          </h1>
          <input
            v-if="boardTitleEditing"
            ref="boardTitleInput"
            v-model="board.title"
            v-focus
            class="kanri-board-title bg-elevation-2 border-accent text-no-overflow rounded-md border text-xl font-semibold tracking-tight outline-none"
            maxlength="500"
            type="text"
            @blur="
              boardTitleEditing = false;
              emitter.emit('updateBoardPin', board);
              updateStorage();
            "
            @keypress.enter="
              boardTitleEditing = false;
              emitter.emit('updateBoardPin', board);
              updateStorage();
            "
          />
          <div class="kanri-board-utilities">
            <KanbanBoardDictation
              :key="board.id"
              :agent-name="board.agentName || 'ChatGPT'"
              v-model:open="boardAgentOpen"
              :messages="board.agentConversation ?? []"
              :pending="boardAgentPending"
              @send="sendBoardDictation"
            />
            <button
              type="button"
              class="grid size-8 shrink-0 place-items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              :class="boardView === 'notes' ? 'bg-elevation-3' : 'bg-elevation-1 bg-elevation-2-hover'"
              :aria-pressed="boardView === 'notes'"
              aria-label="Project notes"
              title="Project notes"
              @click="boardView = 'notes'"
            >
              <PhNotePencil class="size-5" aria-hidden="true" />
            </button>
            <div v-if="pinnedToolbarItems.length" class="flex max-w-[min(40vw,18rem)] items-center gap-1 overflow-x-auto p-1"
              role="group" aria-label="Pinned project views">
              <button v-for="item in pinnedToolbarItems" :key="item.id" type="button"
                class="grid size-8 shrink-0 place-items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                :class="item.current ? 'bg-elevation-3' : 'bg-elevation-1 bg-elevation-2-hover'"
                :aria-pressed="item.current" :aria-label="item.label" :title="item.label" @click="item.select">
                <component :is="item.icon" class="size-5" aria-hidden="true" />
              </button>
            </div>
            <KanbanNotificationBell
              :state="notificationState"
              @default-reminder="setDefaultReminder"
              @desktop="setDesktopAlerts"
              @read-all="markNotificationsRead"
              @open-entry="openNotification"
            />
            <KanbanZoomAdjustment
              class="kanri-board-zoom"
              v-if="boardView === 'board'"
              v-model="columnZoomLevel"
            />

            <KanbanBoardMenu :groups="boardMenuGroups" :pinned-ids="pinnedToolbarIds"
              @toggle-shortcut="toggleToolbarShortcut" />
          </div>
        </div>
        <div class="kanri-board-tools">
          <div
            class="kanri-view-switch text-normal flex max-w-full flex-wrap items-center rounded-lg p-0.5" role="group" :aria-label="$t('pages.kanban.boardTools.board')"
          >
            <button
              type="button"
              class="rounded px-2 py-1 text-sm"
              :class="{
                'bg-elevation-3 font-semibold': boardView === 'board',
              }"
              :aria-pressed="boardView === 'board'"
              @click="boardView = 'board'"
            >
              {{ $t("pages.kanban.boardTools.board") }}
            </button>
            <button
              type="button"
              class="rounded px-2 py-1 text-sm"
              :class="{
                'bg-elevation-3 font-semibold': boardView === 'table',
              }"
              :aria-pressed="boardView === 'table'"
              @click="boardView = 'table'"
            >
              {{ $t("pages.kanban.boardTools.table") }}
            </button>
            <button
              type="button"
              class="rounded px-2 py-1 text-sm"
              :class="{
                'bg-elevation-3 font-semibold': boardView === 'calendar',
              }"
              :aria-pressed="boardView === 'calendar'"
              @click="boardView = 'calendar'"
            >
              Calendar
            </button>
            <button
              v-if="board.gitHistory"
              type="button"
              class="flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              :class="{ 'bg-elevation-3 font-semibold': boardView === 'git' }"
              :aria-pressed="boardView === 'git'"
              @click="boardView = 'git'"
            >
              <PhGitBranch class="size-4" aria-hidden="true" />
              Git history
            </button>
            <button
              v-if="board.mapEnabled"
              type="button"
              class="flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-sm"
              :aria-pressed="boardView === 'map'"
              @click="boardView = 'map'"
            >
              <PhMapTrifold class="size-4" aria-hidden="true" />
              Map
            </button>
          </div>
          <div class="kanri-board-filters">
            <KanbanTrelloSync
              v-if="board.id === route.params.id && board.title"
              :key="board.id"
              :board="board"
              :blocked="editCardModalVisible || editTagModalVisible || boardTitleEditing || columnTitleEditing || columnCardAddMode || !draggingEnabled"
              :commit="commitTrelloBoard"
            />
            <KanbanSearchBar v-if="!['git', 'map', 'overview', 'agentQueue', 'notes'].includes(boardView)" v-model="searchQuery" />
            <Dropdown v-if="!['git', 'map', 'overview', 'agentQueue', 'notes'].includes(boardView)" align="start">
              <template #trigger>
                <span
                  class="bg-elevation-1 bg-elevation-2-hover text-normal inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-sm"
                >
                  <PhFunnelSimple class="size-4" />
                  {{ $t(`pages.kanban.boardTools.filters.${boardFilter}`) }}
                  <span
                    v-if="boardFilter !== 'all' || searchQuery.trim()"
                    class="text-dim-1"
                  >
                    {{ matchingCardCount }}
                  </span>
                </span>
              </template>
              <template #content>
                <DropdownMenuRadioGroup v-model="boardFilter">
                  <DropdownMenuRadioItem
                    v-for="filter in boardFilters"
                    :key="filter"
                    :value="filter"
                    class="bg-elevation-2-hover text-normal flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-elevation-3"
                  >
                    <span class="w-4 text-center" aria-hidden="true">{{
                      boardFilter === filter ? "✓" : ""
                    }}</span>
                    {{ $t(`pages.kanban.boardTools.filters.${filter}`) }}
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </template>
            </Dropdown>
          </div>
        </div>
      </header>

      <KanbanListCelebration ref="listCelebration" />
      <div v-if="boardView === 'map'" class="kanri-map-content">
        <KanbanMapView :key="board.id" :board-id="board.id" :board-title="board.title" :places="board.mapPlaces ?? []" :routes="board.mapRoutes ?? []" :columns="activeColumns"
          :card-ids="routeCardIds" :focus-place="mapFocusPlace" @update:places="saveBoardPlaces"
          @open-card="openEditCardModal" @import-gpx="saveGpxImport" @save-route="saveBoardRoute" @create-route-cards="createRouteCards" />
      </div>
      <div v-else-if="boardView === 'overview'" class="kanri-project-pane">
        <KanbanProjectOverview :entries="cardEntries" :blocked="blockedIds" :now="boardTime"
          :routes="board.mapEnabled ? board.mapRoutes ?? [] : []" :repository="board.gitHistory?.repository"
          @open-card="openRelatedCard" @navigate="boardView = $event" />
      </div>
      <KanbanAgentQueue v-else-if="boardView === 'agentQueue'"
        :items="agentQueue" :agent-name="board.agentName || 'ChatGPT'"
        @open-card="openRelatedCard" @start="startQueuedCard" />
      <KanbanProjectNotes v-else-if="boardView === 'notes'" :key="board.id"
        :notes="notebook" :save-note="saveProjectNote" :delete-note="deleteProjectNote" />
      <div v-else-if="boardView === 'git'" class="kanri-project-pane">
        <KanbanGitHistory :settings="board.gitHistory" @update:settings="setGitHistory" />
      </div>
      <div v-else-if="boardView === 'celebrations'" class="kanri-project-pane">
        <KanbanCelebrationSettings
          :columns="activeColumns"
          @change="setListCelebration"
          @preview="listCelebration?.play($event)"
        />
      </div>
      <div v-else-if="boardView === 'workflow'" class="kanri-project-pane">
        <KanbanWorkflowRules :board="board" :columns="activeColumns" @agent-name="setAgentName" @completion="setChecklistCompletion" @destination="setChecklistDestination" @completion-destination="setCompletionDestination" @start="setStartOnArrival" @save-button="saveCardWorkflow" @remove-button="removeCardWorkflow" @save-linked-rule="saveLinkedRule" @create-template="createWorkflowTemplate" @remove-linked-rule="removeLinkedRule" />
      </div>
      <div v-else-if="boardView === 'bulk'" class="kanri-project-pane">
        <KanbanBulkMove :columns="activeColumns" @move="bulkMove" />
      </div>
      <div v-else-if="boardView === 'timeline'" class="kanri-project-pane">
        <KanbanBoardTimeline :rows="matchingRows" :blockers="blockerLabels" :project-deadline="board.projectDeadline"
          :logged-seconds="projectLoggedSeconds" @open-card="openEditCardModal" />
      </div>
      <div v-else-if="boardView === 'activity'" class="kanri-project-pane">
        <KanbanBoardActivity :columns="board.columns" @open-card="openEditCardModal" />
      </div>
      <div v-else-if="boardView === 'recovery'" class="kanri-project-pane">
        <KanbanBoardRecovery :board-id="board.id" @restored="boards.push($event)" />
      </div>
      <div v-else-if="managementMode" class="kanri-project-pane">
        <KanbanBoardManage
          :board="board"
          :mode="managementMode"
          @restoreList="restoreList"
          @restoreCard="restoreCard"
          @deleteArchived="deleteArchivedItem"
          @useTemplate="useTemplate"
          @removeTemplate="removeTemplate"
          @addField="addField"
          @renameField="renameField"
          @removeField="toggleField"
        />
      </div>
      <div
        v-else-if="boardView === 'calendar'"
        class="kanri-project-pane"
      >
        <KanbanBoardCalendar
          :key="board.id"
          :board-id="board.id"
          :board-title="board.title"
          :all-rows="calendarRows"
          :rows="matchingRows"
          :today="localDateKey(boardTime)"
          @openCard="openEditCardModal"
        />
      </div>
      <div
        v-else-if="boardView === 'table'"
        class="kanri-project-pane"
      >
        <div class="mb-2 flex flex-wrap items-center justify-end gap-2">
          <p v-if="checklistPdfStatus" role="status" class="text-sm">{{ checklistPdfStatus }}</p>
          <button type="button" class="bg-elevation-1 bg-elevation-2-hover inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm disabled:opacity-60"
            :disabled="!tableRows.length || exportingChecklist" @click="exportTableChecklist">
            <PhExport class="size-4" aria-hidden="true" />
            {{ exportingChecklist ? "Preparing checklist…" : "Export checklist PDF" }}
          </button>
        </div>
        <div
          class="kanri-view-enter kanri-desktop-panel kanri-desktop-table bg-elevation-1 text-normal overflow-x-auto rounded-lg border border-elevation-3"
        >
          <table class="w-full min-w-[560px] text-left text-sm">
            <thead class="bg-elevation-2">
              <tr>
                <th class="px-3 py-2" scope="col">
                  {{ $t("pages.kanban.boardTools.card") }}
                </th>
                <th class="px-3 py-2" scope="col">
                  {{ $t("pages.kanban.boardTools.column") }}
                </th>
                <th
                  class="px-3 py-2"
                  scope="col"
                  :aria-sort="tableSort === 'due' ? 'ascending' : 'none'"
                >
                  <button
                    type="button"
                    class="underline-offset-2 hover:underline"
                    @click="toggleTableSort('due')"
                  >
                    {{ $t("pages.kanban.boardTools.deadline")
                    }}{{ tableSort === "due" ? " ↑" : "" }}
                  </button>
                </th>
                <th
                  class="px-3 py-2"
                  scope="col"
                  :aria-sort="tableSort === 'priority' ? 'descending' : 'none'"
                >
                  <button
                    type="button"
                    class="underline-offset-2 hover:underline"
                    @click="toggleTableSort('priority')"
                  >
                    {{ $t("modals.editCard.priority")
                    }}{{ tableSort === "priority" ? " ↓" : "" }}
                  </button>
                </th>
                <th class="px-3 py-2" scope="col">
                  {{ $t("modals.editCard.taskTitle") }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="{ card, column } in tableRows"
                :key="`${column.id}:${card.id}`"
                class="bg-elevation-2-hover border-t border-elevation-3"
              >
                <td class="px-3 py-2">
                  <button
                    type="button"
                    class="text-left font-medium hover:underline"
                    @click="openEditCardModal(column.id, card)"
                  >
                    <span
                      v-if="card.isDueDateCompleted"
                      class="mr-1 text-green-500"
                      :aria-label="$t('modals.editCard.completed')"
                      >✓</span
                    >
                    {{ card.name }}
                  </button>
                </td>
                <td class="px-3 py-2">{{ column.title }}</td>
                <td class="whitespace-nowrap px-3 py-2">
                  {{ formatTableDate(card) }}
                </td>
                <td class="px-3 py-2">
                  {{ formatTablePriority(card) }}
                </td>
                <td class="px-3 py-2">
                  {{ formatTableTasks(card) }}
                </td>
              </tr>
              <tr v-if="!tableRows.length">
                <td colspan="5" class="px-3 py-6 text-center text-dim-1">
                  {{ $t("pages.kanban.boardTools.empty") }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else class="kanri-board-viewport relative isolate" :style="cssVars">
        <div v-if="wallpaperImage" class="kanri-board-wallpaper" aria-hidden="true">
          <img :key="wallpaperImage" :src="wallpaperImage" alt="" draggable="false" @error="onWallpaperError" />
        </div>
        <div
          id="kanban-cols-container"
          v-dragscroll:nochilddrag
          class="custom-scrollbar-horizontal relative flex max-h-screen flex-col overflow-y-hidden"
        >
        <div class="kanri-board-content pointer-events-none h-full w-max min-w-full">
          <div class="pointer-events-auto pl-8">
            <div class="pt-4">
              <Container
                non-drag-area-selector="nodrag"
                orientation="horizontal"
                class="flex-row gap-2"
                drag-handle-selector=".dragging-handle"
                group-name="columns"
                :get-ghost-parent="getGhostParent"
                :get-child-payload="(index: number) => activeColumns[index]"
                @drop="onDrop"
              >
                <Draggable
                  v-for="(column, index) in activeColumns"
                  :key="column.id"
                >
                  <KanbanColumn
                    :id="column.id"
                    :cards-list="column.cards"
                    :trello-members="board.trelloMembers"
                    :agent-name="board.agentName || 'ChatGPT'"
                    :class="
                      draggingEnabled ? 'dragging-handle' : 'nomoredragging'
                    "
                    :col-index="index"
                    :title="column.title"
                    :zoom-level="columnZoomLevel"
                    :add-to-top-button-shown="columnAddToTopButtonEnabled"
                    :card-count-display-enabled="columnCardCountEnabled"
                    :card-search-query="searchQuery"
                    :board-filter="boardFilter"
                    :blocked-ids="blockedIds"
                    :subcard-progress="subcardProgress"
                    @open-card-links="openCardLinks"
                    :board-time="boardTime.getTime()"
                    @disableDragging="draggingEnabled = false"
                    @enableDragging="draggingEnabled = true"
                    @openEditCardModal="openEditCardModal"
                    @request-card-archive="confirmCardArchive"
                    @removeColumn="openColumnRemoveDialog(column.id)"
                    @archiveColumn="archiveList"
                    @removeColumnNoConfirmation="removeColumn"
                    @setColumnEditIndex="setColumnEditIndex"
                    @updateStorage="updateColumnProperties"
                    @cardArrived="onDraggedCardArrival"
                  />
                </Draggable>
                <div class="pr-8">
                  <div
                    class="nodrag bg-elevation-1 bg-elevation-2-hover mr-8 flex h-min cursor-pointer flex-row items-center gap-2 rounded-md p-2"
                    @click="addColumn()"
                  >
                    <PlusIcon class="text-accent size-6" />
                    <span :class="activeColumns.length === 0 ? '' : 'hidden'"
                      >Add Column</span
                    >
                  </div>
                </div>
              </Container>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { recordBoardColumnChanges, recordColumnEntry } from "@/utils/cardStatusHistory";
import { loggedCardSeconds } from "@/utils/cardTimeTracking";
import type { LinkedCardRule } from "@/types/kanban-types";
import { createLinkedCards, validLinkedCardRule } from "@/utils/linkedCardRules";
import { pruneBoardArchive, removeFromBoardArchive, type ArchiveDeletion } from "@/utils/boardArchive";
import KanbanProjectNotes from "@/components/kanban/ProjectNotes.vue";
import { projectNotebook, type ProjectNote } from "@/utils/projectNotes";
import KanbanBoardMenu, { type BoardMenuGroup } from "@/components/kanban/BoardMenu.vue";
import KanbanBoardRecovery from "@/components/kanban/BoardRecovery.vue";
import { BoardUndo, boardState } from "@/utils/boardUndo";
import type {
  Board,
  Card,
  Column,
  CustomField,
  Tag,
} from "@/types/kanban-types";
import type { Ref } from "vue";
import { savedAgentProvider } from "@/utils/agentProvider";
import { activeCardEntries, blockedCards, closesCardCycle } from "@/utils/cardRelationships";
import { cardAssignees } from "@/utils/cardAssignees";
import type { AgentJobResult, CardAssignee, CardComment, CardWorkflowButton, ListCelebration } from "@/types/kanban-types";

import { useTauriStore } from "@/stores/tauriStore";

import { applyDrag } from "@/utils/drag-n-drop";
import emitter from "@/utils/emitter";
import type { BoardRoute } from "@/types/kanban-types";
import { formatRouteDistance, formatRouteDuration, routeModeLabel } from "@/utils/boardRoutes";
import type { PlaceMatch } from "@/utils/placeSearch";
import { editAgentPlace, resolveAgentPlace, type AgentPlaceEdit } from "@/utils/agentPlaces";
import { generateUniqueID } from "@/utils/idGenerator";
import { tagColor, tagStyle } from "@/utils/tagColors";
import {
  cardDueAt,
  filterBoardCards,
  type BoardFilter,
} from "@/utils/boardCards";

import { PlusIcon } from "@heroicons/vue/24/solid";
import {
  PhArchive,
  PhArrowClockwise,
  PhArrowCounterClockwise,
  PhClock,
  PhCalendar,
  PhFunnelSimple,
  PhImage,
  PhInfo,
  PhLayout,
  PhLifebuoy,
  PhPushPinSlash,
  PhSlidersHorizontal,
  PhTrash,
  PhCopy,
  PhPencil,
  PhExport,
  PhPushPin,
  PhSparkle,
  PhFlowArrow,
  PhRobot,
  PhNotePencil,
  PhGitBranch,
  PhMapTrifold,
  PhArrowsLeftRight,
  PhChartBarHorizontal,
  PhClockCounterClockwise,
  PhMagnifyingGlass,
  PhTag,
} from "@phosphor-icons/vue";

import { save } from "@tauri-apps/plugin-dialog";
import { writeFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import {
  instantiateCard,
  localDateKey,
  recordCardActivity,
  runScheduledCards,
} from "@/utils/cardFeatures";
import {
  deadlineReminderOptions,
  notificationStorageKey,
  type BoardNotifications,
  type DeadlineNotification,
} from "@/utils/boardNotifications";
import { useConfirmDialog, useElementSize, useLocalStorage, useNow } from "@vueuse/core";
//@ts-expect-error this library doesn't have types
import { Container, Draggable } from "vue3-smooth-dnd";
import { useI18n } from "vue-i18n";

const store = useTauriStore().store;
const route = useRoute();
const router = useRouter();

const { t } = useI18n();

const undoHistory = new BoardUndo();
const undoStatus = ref("");
const undoLabel = ref("");
const redoLabel = ref("");
let lastBoardState = "";
let undoTimer: ReturnType<typeof setTimeout> | undefined;
function refreshUndoLabels() {
  undoLabel.value = undoHistory.peek(false)?.label ?? "";
  redoLabel.value = undoHistory.peek(true)?.label ?? "";
}
function announceUndo(message: string) {
  undoStatus.value = message;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => { undoStatus.value = ""; }, 6500);
}
function applyBoardUndo(redo = false) {
  if (!draggingEnabled.value && !editCardModalVisible.value) return;
  const result = undoHistory.step(redo, boardState(board.value));
  if (!result) return;
  if (editCardModalVisible.value) closeEditCardModal();
  board.value = {
    ...result.board,
    agentJobResults: board.value.agentJobResults,
    handledAgentReplies: board.value.handledAgentReplies,
  };
  lastBoardState = boardState(board.value);
  refreshUndoLabels();
  announceUndo(`${redo ? "Redid" : "Undid"} ${result.label.toLowerCase()}`);
  void updateStorage();
}
function undoShortcut(event: KeyboardEvent) {
  if (event.defaultPrevented || (!event.ctrlKey && !event.metaKey) || event.altKey || event.repeat ||
    (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable], [data-command-palette]"))) return;
  const key = event.key.toLowerCase();
  if (key !== "z" && key !== "y") return;
  const redo = event.shiftKey || key === "y";
  if (!undoHistory.peek(redo)) return;
  event.preventDefault();
  applyBoardUndo(redo);
}

const boards: Ref<Array<Board>> = ref([]);
const board: Ref<Board> = ref({ columns: [], id: "123", title: "" });
const { move: movePersonalReminder } = useCardReminders();
const notificationState = ref<BoardNotifications>({
  defaultReminder: "off",
  desktop: true,
  inbox: [],
});
let notificationsLoaded = false;
let readingReplies = false;
let replyTimer: ReturnType<typeof setInterval> | undefined;
const draggingEnabled = ref(true);
const isPinned = ref(false);

const searchQuery = ref("");
const boardFilter = ref<BoardFilter>("all");
const boardFilters: BoardFilter[] = [
  "all",
  "open",
  "ready",
  "blocked",
  "complete",
  "overdue",
  "week",
];
const boardTime = useNow({ interval: 60_000 });
type ManagementView = "archive" | "templates" | "fields";
const boardToolbar = ref<HTMLElement | null>(null);
const { height: boardToolbarHeight } = useElementSize(boardToolbar, undefined, { box: "border-box" });
const boardHeaderStyle = computed(() => boardToolbarHeight.value
  ? { "--kanri-board-toolbar-height": `${boardToolbarHeight.value}px` }
  : undefined);
const boardView = ref<"board" | "table" | "calendar" | "celebrations" | "workflow" | "bulk" | "timeline" | "activity" | "recovery" | "git" | "map" | "overview" | "agentQueue" | "notes" | ManagementView>("board");
const usesStructuredWorkspace = computed(() => boardView.value !== "board");
const managementMode = computed(() => {
  const view = boardView.value;
  return view === "archive" || view === "templates" || view === "fields" ? view : undefined;
});

const boardMenuGroups = computed<BoardMenuGroup[]>(() => {
  function view(id: typeof boardView.value, label: string, icon: BoardMenuGroup["items"][number]["icon"]) {
    return { id, label, icon, current: boardView.value === id, pinnable: id !== "notes", select: () => { boardView.value = id; } };
  }
  return [
    { label: "Views and planning", items: [
      view("overview", "Project overview", PhChartBarHorizontal),
      view("timeline", "Timeline", PhClock),
      view("notes", "Project notes", PhNotePencil),
      view("agentQueue", "Agent work queue", PhRobot),
      view("git", "Git history", PhGitBranch),
      { id: "workspace", label: "Search cards", icon: PhMagnifyingGlass, select: () => router.push("/workspace") },
    ] },
    { label: "Cards and workflows", items: [
      view("bulk", "Bulk move", PhArrowsLeftRight),
      view("workflow", "Workflow rules", PhFlowArrow),
      view("templates", "Card templates", PhLayout),
      view("fields", "Custom fields", PhSlidersHorizontal),
      { id: "tags", label: t("pages.kanban.editTags"), icon: PhTag, select: () => { editTagModalVisible.value = true; } },
      view("archive", "Archive", PhArchive),
    ] },
    { label: "Activity and recovery", items: [
      view("activity", "Activity log", PhClockCounterClockwise),
      view("recovery", "Board recovery", PhLifebuoy),
      { id: "undo", label: "Undo", icon: PhArrowCounterClockwise, shortcut: "Ctrl+Z", disabled: !undoLabel.value, select: () => applyBoardUndo() },
      { id: "redo", label: "Redo", icon: PhArrowClockwise, shortcut: "Ctrl+Shift+Z", disabled: !redoLabel.value, select: () => applyBoardUndo(true) },
    ] },
    { label: "Board settings", items: [
      { id: "deadline", label: "Project deadline", icon: PhCalendar, select: openProjectDeadline },
      { id: "rename", label: t("pages.kanban.renameBoardAction"), icon: PhPencil, select: () => renameBoardModal(getBoardIndex()) },
      { id: "pin", label: t(isPinned.value ? "pages.kanban.unpinBoardAction" : "pages.kanban.pinBoardAction"), icon: isPinned.value ? PhPushPinSlash : PhPushPin, select: toggleBoardPin },
      { id: "map-toggle", label: board.value.mapEnabled ? "Hide Map view" : "Enable Map view", icon: PhMapTrifold, select: toggleBoardMap },
      { id: "background", label: t("pages.kanban.changeBackground"), icon: PhImage, select: () => { showCustomBgModal.value = true; } },
      ...(board.value.background?.photoCredit ? [{ id: "credit", label: "Photo credit", icon: PhInfo, select: openBackgroundCredit }] : []),
      view("celebrations", "List celebrations", PhSparkle),
      { id: "duplicate", label: t("pages.kanban.duplicateBoardAction"), icon: PhCopy, select: duplicateBoard },
      { id: "export", label: t("pages.kanban.exportBoardAction"), icon: PhExport, select: exportBoardToJson },
    ] },
    { label: "", items: [
      { id: "delete", label: t("pages.kanban.deleteBoardAction"), icon: PhTrash, danger: true, select: () => deleteBoardModal(getBoardIndex()) },
    ] },
  ];
});
const toolbarShortcuts = useLocalStorage<Record<string, string[]>>("kanri-project-toolbar-shortcuts", {});
const toolbarShortcutItems = computed(() => boardMenuGroups.value.flatMap((group) => group.items.filter((item) => item.pinnable)));
const pinnedToolbarIds = computed(() => toolbarShortcuts.value[board.value.id] ?? []);
const pinnedToolbarItems = computed(() => pinnedToolbarIds.value.flatMap((id) =>
  toolbarShortcutItems.value.filter((item) => item.id === id)
));

function toggleToolbarShortcut(id: string) {
  const boardId = board.value.id;
  if (!boardId || !toolbarShortcutItems.value.some((item) => item.id === id)) return;
  const ids = pinnedToolbarIds.value;
  toolbarShortcuts.value = {
    ...toolbarShortcuts.value,
    [boardId]: ids.includes(id) ? ids.filter((entry) => entry !== id) : [...ids, id],
  };
}

const activeColumns = computed(() =>
  board.value.columns.filter((column) => !column.archivedAt)
);
const cardEntries = computed(() => activeCardEntries(activeColumns.value));
const cardIndex = computed(() => new Map(cardEntries.value.map((entry) => [entry.id, entry])));
const subcardProgress = computed(() => {
  const values = new Map<string, { complete: number; total: number }>();
  for (const { card } of cardEntries.value) {
    if (!card.parentCardId || !cardIndex.value.has(card.parentCardId)) continue;
    const progress = values.get(card.parentCardId) ?? { complete: 0, total: 0 };
    progress.total++;
    if (card.isDueDateCompleted) progress.complete++;
    values.set(card.parentCardId, progress);
  }
  return values;
});
const showCardLinks = ref(false);

function openCardLinks(columnId: string, card: Card) {
  openEditCardModal(columnId, card);
  showCardLinks.value = true;
}

const notebook = computed(() => projectNotebook(board.value));

function writeNotebook(notes: ProjectNote[], checkpoint = false) {
  board.value.projectNotebook = notes;
  delete board.value.projectNotes;
  return updateStorage(undefined, undefined, checkpoint) ?? Promise.resolve(false);
}

function saveProjectNote(note: ProjectNote) {
  const exists = notebook.value.some((entry) => entry.id === note.id);
  return writeNotebook(exists
    ? notebook.value.map((entry) => entry.id === note.id ? note : entry)
    : [note, ...notebook.value]);
}

function deleteProjectNote(id: string) {
  return writeNotebook(notebook.value.filter((note) => note.id !== id), true);
}
const blockedIds = computed(() => blockedCards(cardIndex.value));
const blockerLabels = computed(() => new Map<string, string[]>([...blockedIds.value].map((id) => {
  const links = cardIndex.value.get(id)?.card.blockedBy ?? [];
  const names = links.flatMap((key) => {
    const card = cardIndex.value.get(key)?.card;
    return card && !card.isDueDateCompleted ? [card.name] : [];
  });
  return [id, names];
})));

const sendingQueueIds = reactive(new Set<string>());
const agentQueue = computed(() => cardEntries.value.flatMap((entry) => {
  const { card, id } = entry;
  if (card.isDueDateCompleted || !cardAssignees(card).includes("agent")) return [];
  const recentRequest = card.comments?.findLast((comment) => comment.author === "me" && comment.request);
  const recentReply = recentRequest
    ? card.comments?.findLast((comment) => comment.author === "agent" && comment.inReplyTo === recentRequest.id)
    : card.comments?.findLast((comment) => comment.author === "agent");
  const pending = sendingQueueIds.has(id) || Boolean(recentRequest && !recentReply &&
    boardTime.value.getTime() - Date.parse(recentRequest.at) < 300_000);
  const blockers = blockerLabels.value.get(id) ?? [];
  const status = pending ? "Running" : blockers.length ? "Blocked" : recentReply ? "Waiting for you" : "Ready";
  return [{ ...entry, blockers, status, reply: recentReply?.text, canStart: !pending && !blockers.length }];
}));

async function startQueuedCard(id: string, instruction: string) {
  const item = agentQueue.value.find((entry) => entry.id === id);
  const text = instruction.trim().slice(0, 2000);
  if (!item?.canStart || !text || !notificationsLoaded) return;
  sendingQueueIds.add(id);
  try {
    await commentCard(item.column.id, id, `@${board.value.agentName || "ChatGPT"} ${text}`, text, false);
  } finally {
    sendingQueueIds.delete(id);
  }
}

function openRelatedCard(id: string) {
  const entry = cardIndex.value.get(id);
  if (entry) openEditCardModal(entry.column.id, entry.card);
}

function linkCurrentCard(kind: string, targetId: string, remove = false) {
  const id = currentlyActiveCardInfo.card?.id;
  const entry = id && cardIndex.value.get(id);
  const target = cardIndex.value.get(targetId);
  if (!entry || !target || entry.id === target.id) return "Choose another active card.";
  const index = new Map(activeCardEntries(board.value.columns, true).map((item) => [item.id, item]));
  if (kind === "blocker") {
    const blockers = entry.card.blockedBy ?? [];
    if (!remove && closesCardCycle(index, entry.id, target.id, "blockedBy")) {
      return "These cards would block each other.";
    }
    entry.card.blockedBy = remove ? blockers.filter((key) => key !== target.id) : [...new Set([...blockers, target.id])];
    recordCardActivity(entry.card, "dependency", remove ? `Unlinked blocker ${target.card.name}` : `Blocked by ${target.card.name}`);
  } else if (kind === "parent" || kind === "child") {
    const child = kind === "child" ? target : entry;
    const parent = kind === "child" ? entry : target;
    if (!remove && closesCardCycle(index, child.id, parent.id, "parentCardId")) {
      return "A card cannot be its own ancestor.";
    }
    if (remove) {
      if (child.card.parentCardId !== parent.id) return "The parent has changed. Try again.";
      delete child.card.parentCardId;
    } else {
      child.card.parentCardId = parent.id;
    }
    recordCardActivity(child.card, "subcard", remove ? `Unlinked from ${parent.card.name}` : `Subcard of ${parent.card.name}`);
  } else {
    return "Choose a relationship type.";
  }
  void updateStorage();
}

function createSubcard(title: string) {
  const id = currentlyActiveCardInfo.card?.id;
  const parent = id && cardIndex.value.get(id);
  const name = title.trim().slice(0, 500);
  if (!parent || !name || name === "---") return "Enter a subcard title.";
  const child: Card = { id: generateUniqueID(), name, parentCardId: parent.id };
  recordCardActivity(child, "created", `Subcard of ${parent.card.name}`);
  applyListArrival(child, parent.column);
  parent.column.cards = [...parent.column.cards, child];
  void updateStorage();
}

function saveCardWorkflow(button: CardWorkflowButton) {
  const buttons = board.value.cardWorkflowButtons ?? [];
  const name = button.name.trim().slice(0, 60);
  const instruction = button.agentInstruction?.trim().slice(0, 2000) || undefined;
  const due = button.dueInDays;
  if (!name || (due !== undefined && (!Number.isInteger(due) || due < 0 || due > 365))) return;
  if (button.listId && !activeColumns.value.some(({ id }) => id === button.listId)) return;
  if (!button.listId && !button.assignee && due === undefined && !instruction) return;
  const next = { ...button, name, agentInstruction: instruction };
  if (button.id) {
    board.value.cardWorkflowButtons = buttons.map((saved) => saved.id === button.id ? next : saved);
  } else if (buttons.length < 12) {
    board.value.cardWorkflowButtons = [...buttons, { ...next, id: generateUniqueID() }];
  }
  void updateStorage();
}

function removeCardWorkflow(id: string) {
  board.value.cardWorkflowButtons = board.value.cardWorkflowButtons?.filter((button) => button.id !== id);
  void updateStorage();
}

const workflowAssignees = {
  me: ["me"], agent: ["agent"], both: ["me", "agent"], none: [],
} satisfies Record<NonNullable<CardWorkflowButton["assignee"]>, CardAssignee[]>;

async function runCardWorkflow(id: string) {
  const cardId = currentlyActiveCardInfo.card?.id;
  const source = cardId && cardIndex.value.get(cardId);
  const button = board.value.cardWorkflowButtons?.find((item) => item.id === id);
  if (!source || !button) return "This workflow or card is unavailable.";
  const destination = button.listId ? activeColumns.value.find((column) => column.id === button.listId) : source.column;
  if (!destination) return "The destination list is unavailable. Edit the workflow in Workflow rules.";
  if (destination !== source.column) {
    if (!moveBoardCard(source.column.id, source.id, board.value, destination.id, true)) return "Could not move the card.";
    currentlyActiveCardInfo.columnId = destination.id;
    void nextTick(() => celebrateCardArrival(destination));
  }
  if (button.assignee) setCardAssignees(source.card, workflowAssignees[button.assignee]);
  if (button.dueInDays !== undefined) {
    const due = new Date();
    due.setDate(due.getDate() + button.dueInDays);
    due.setHours(23, 59, 0, 0);
    source.card.dueDate = due.toISOString();
    delete source.card.remindedFor;
  }
  recordCardActivity(source.card, "workflow", button.name);
  if (button.agentInstruction) {
    await commentCard(destination.id, source.id, `@${board.value.agentName || "ChatGPT"} ${button.agentInstruction}`, button.agentInstruction, false);
    return "Workflow ran. Check card comments for the agent response.";
  }
  await updateStorage();
  checkScheduledCards();
  return "Workflow applied.";
}

const boardAgentOpen = ref(false);
const sendingBoardAgentRequest = ref(false);
const boardAgentPending = computed(() => {
  const last = board.value.agentConversation?.at(-1);
  return sendingBoardAgentRequest.value ||
    Boolean(last?.author === "me" && boardTime.value.getTime() - Date.parse(last.at) < 300_000);
});

async function sendBoardDictation(text: string) {
  if (boardAgentPending.value || !notificationsLoaded) return;
  const boardId = board.value.id;
  const requestId = generateUniqueID();
  const conversation = (board.value.agentConversation ??= []);
  const now = new Date();
  const context = {
    board: board.value.title,
    today: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    boardCards: board.value.columns.flatMap((list) =>
      list.cards.filter((card) => card.id && card.name !== "---").map((card) => ({
        ...agentCardContext(card), list_id: list.id,
      }))
    ).slice(0, 100),
    lists: board.value.columns.map(({ id, title, archivedAt }) => ({ id, title, archived: Boolean(archivedAt) })),
    labels: (board.value.globalTags ?? []).map(({ id, text }) => ({ id, text })),
    recentMessages: conversation.slice(-12).map(({ author, text }) => ({ author, text: text.slice(0, 1800) })),
  };

  sendingBoardAgentRequest.value = true;
  conversation.push({ id: requestId, author: "me", request: true, text, at: now.toISOString() });
  try {
    await updateStorage();
    await invoke("run_agent_mention", { request: { boardId, requestId, text, context, provider: await savedAgentProvider() } });
    if (board.value.id === boardId) await collectAgentReplies();
  } catch (reason) {
    if (board.value.id !== boardId) return;
    (board.value.agentConversation ??= []).push({
      id: generateUniqueID(), author: "agent", inReplyTo: requestId, failed: true,
      text: typeof reason === "string" && reason === "Invalid agent request."
        ? "This board or message is too large to send to the agent."
        : "Kanri could not hand the request to your agent.",
      at: new Date().toISOString(),
    });
    await updateStorage();
  } finally {
    sendingBoardAgentRequest.value = false;
  }
}

const listCelebration = ref<{
  play: (effect: ListCelebration, point?: { x: number; y: number }) => void;
} | null>(null);

function setListCelebration(columnId: string, value: string) {
  const column = activeColumns.value.find((entry) => entry.id === columnId);
  if (!column) return;
  if (value === "off") delete column.celebration;
  else if (value === "fireworks" || value === "confetti") column.celebration = value;
  else return;
  updateStorage();
}

function celebrateCardArrival(column: Column, point?: { x: number; y: number }) {
  if (column.celebration) listCelebration.value?.play(column.celebration, point);
}

function applyListArrival(card: Card, column: Column) {
  if (column.startDateOnArrival && !card.startDate) {
    card.startDate = localDateKey(new Date());
    recordCardActivity(card, "planning", "Start date set by workflow rule");
    return true;
  }
  return false;
}

function onDraggedCardArrival(columnId: string, point: { x: number; y: number }, cardId?: string) {
  const column = activeColumns.value.find((entry) => entry.id === columnId);
  const card = column?.cards.find((entry) => entry.id === cardId);
  if (!column || !card) return;
  if (applyListArrival(card, column)) updateStorage("Moved card", cardId ? `drag:${cardId}` : undefined);
  celebrateCardArrival(column, point);
}

function setAgentName(name: string) {
  board.value.agentName = name.trim().slice(0, 60) || undefined;
  updateStorage();
}

function editSyncedComment(columnId: string, cardId: string | undefined, id: string, text?: string) {
  mutateCardData(columnId, cardId, (card) => {
    const comment = card.comments?.find((entry) => entry.id === id);
    if (!comment || comment.author !== "me" || comment.request || comment.inReplyTo ||
        (comment.trelloAuthor && (!board.value.trelloViewerId || comment.trelloAuthorId !== board.value.trelloViewerId))) return;
    if (text === undefined) comment.trelloDelete = true;
    else if (text.trim()) comment.text = text.trim().slice(0, 8000);
  }, "comment");
}

function setCardAssignees(card: Card, values: CardAssignee[]) {
  const hadAgent = cardAssignees(card).includes("agent");
  card.assignees = [...new Set(values)];
  if (!hadAgent && values.includes("agent")) card.agentAssignedAt = new Date().toISOString();
  else if (!values.includes("agent")) delete card.agentAssignedAt;
}

function assignCard(columnId: string, cardId: string | undefined, values: CardAssignee[]) {
  mutateCardData(columnId, cardId, (card) => setCardAssignees(card, values), "assignment");
}

async function commentCard(columnId: string, cardId: string | undefined, value: string, instruction?: string, assignAgent = true) {
  const text = value.trim().slice(0, 8000);
  const card = activeColumns.value.find((column) => column.id === columnId)?.cards.find((item) => item.id === cardId);
  if (!text || !cardId || !card) return;
  const boardId = board.value.id;
  const id = generateUniqueID();
  if (instruction && assignAgent && !cardAssignees(card).includes("agent")) {
    card.assignees = [...cardAssignees(card), "agent"];
    card.agentAssignedAt = new Date().toISOString();
  }
  (card.comments ??= []).push({ author: "me", id, text, at: new Date().toISOString(), request: Boolean(instruction) });
  recordCardActivity(card, "comment");
  await updateStorage();
  if (!instruction) return;

  const html = document.createElement("template");
  html.innerHTML = (card.description ?? "").replace(/<\/(?:p|div|li|h[1-6])>/gi, "$& ");
  const wantsMultipleCards = /\b(?:cards|tasks|all|both|every|each|selected)\b/i.test(instruction);
  const context = {
    ...agentCardContext(card),
    cardId,
    labels: (board.value.globalTags ?? []).map(({ id, text }) => ({ id, text })),
    boardCards: wantsMultipleCards ? activeColumns.value.flatMap((list) =>
      list.cards.filter((entry) => entry.id && !entry.archivedAt && entry.name !== "---")
        .map((entry) => ({ ...agentCardContext(entry), list: list.title.slice(0, 120) }))
    ).slice(0, 100) : undefined,
    title: card.name.slice(0, 500),
    description: (html.content.textContent ?? "").slice(0, 6000),
    recentComments: (card.comments ?? []).filter((note) => note.id !== id && !note.failed)
      .slice(-5).map((note) => ({ author: note.author, text: note.text.slice(0, 750) })),
    list: activeColumns.value.find((column) => column.id === columnId)?.title,
    lists: activeColumns.value.slice(0, 40).map(({ id, title }) => ({ id, title: title.slice(0, 120) })),
  };
  try {
    await invoke("run_agent_mention", { request: { boardId, cardId, requestId: id, text: instruction, context, provider: await savedAgentProvider() } });
    if (board.value.id === boardId) await collectAgentReplies();
  } catch {
    if (!notificationsLoaded || board.value.id !== boardId) return;
    (card.comments ??= []).push({
      id: generateUniqueID(), author: "agent", inReplyTo: id, failed: true,
      text: "Kanri could not hand the request to Codex.", at: new Date().toISOString(),
    });
    await updateStorage();
  }
}

type AgentCardJob = {
  id: string;
  type: "create" | "move";
  title?: string;
  cardId?: string;
  columnId: string;
  destinationBoardId?: string;
};

function createAgentCard(column: Column, title: string) {
  const name = title.trim().slice(0, 500);
  if (!name || name === "---") return;
  const card: Card = { name, id: generateUniqueID() };
  recordCardActivity(card, "created", "Created by AI agent");
  applyListArrival(card, column);
  column.cards = [card, ...column.cards];
  return card;
}

function applyAgentCardJob(job: AgentCardJob): AgentJobResult | undefined {
  if (!job || typeof job.id !== "string" || !/^[a-zA-Z0-9-]{1,120}$/.test(job.id) || typeof job.columnId !== "string") return;
  const destinationBoard = boards.value.find((entry) => entry.id === (job.destinationBoardId ?? board.value.id));
  const destination = destinationBoard?.columns.find((entry) => entry.id === job.columnId && !entry.archivedAt);
  if (!destinationBoard || !destination) return { status: "failed", message: "The destination list is unavailable." };
  if (job.type === "create" && typeof job.title === "string" && destinationBoard.id === board.value.id) {
    const card = createAgentCard(destination, job.title);
    return card
      ? { status: "done", message: `Created ${card.name} in ${destination.title}.`, cardId: card.id, boardId: destinationBoard.id }
      : { status: "failed", message: "Enter a card title." };
  }
  if (job.type === "move" && typeof job.cardId === "string") {
    const source = activeColumns.value.find((entry) => entry.cards.some((card) => card.id === job.cardId && !card.archivedAt));
    const card = source?.cards.find((entry) => entry.id === job.cardId);
    if (!source || !card || !cardAssignees(card).includes("agent")) {
      return { status: "failed", message: "The card is unavailable or no longer assigned to the agent." };
    }
    if (source !== destination) {
      if (!moveBoardCard(source.id, job.cardId, destinationBoard, destination.id, true)) {
        return { status: "failed", message: "Could not move the card." };
      }
      if (currentlyActiveCardInfo.card === card) {
        if (destinationBoard.id === board.value.id) currentlyActiveCardInfo.columnId = destination.id;
        else closeEditCardModal();
      }
      if (destinationBoard.id === board.value.id) void nextTick(() => celebrateCardArrival(destination));
    }
    return { status: "done", message: `Moved ${card.name} to ${destination.title}.`, cardId: card.id, boardId: destinationBoard.id };
  }
  return { status: "failed", message: "Unsupported card action." };
}

function agentCardContext(card: Card) {
  return {
    id: card.id, title: card.name.slice(0, 250), dueDate: card.dueDate, startDate: card.startDate,
    priority: card.priority, completed: Boolean(card.isDueDateCompleted), archived: Boolean(card.archivedAt),
    assignees: cardAssignees(card),
    ready: Boolean(card.id && cardIndex.value.has(card.id) && !card.isDueDateCompleted && !blockedIds.value.has(card.id)),
    blockedBy: card.blockedBy?.filter((id) => cardIndex.value.has(id)),
    parentCardId: card.parentCardId && cardIndex.value.has(card.parentCardId) ? card.parentCardId : undefined,
    labels: (card.tags ?? []).map(({ id, text }) => ({ id, text })),
    checklists: (card.checklists ?? []).slice(0, 20),
    checklist: (card.tasks ?? []).slice(0, 20).map(({ id, name, finished, checklistId }) =>
      ({ id, name: name.slice(0, 120), finished, checklistId })),
    places: (board.value.mapPlaces ?? []).filter((place) => place.cardId === card.id).slice(0, 20),
  };
}

type AgentListEdit = { operation: "create" | "rename" | "archive" | "restore"; list_id: string | null; title: string | null };
type AgentReplyAction = {
  complete?: boolean;
  moveTo?: string;
  updateCards?: AgentCardUpdate[];
  createCards?: Array<{ title: string; list_id: string }>;
  boardTitle?: string | null;
  listEdits?: AgentListEdit[];
};

type AgentCardUpdate = {
  card_id: string;
  complete: boolean;
  move_to: string | null;
  title?: string | null;
  description?: string | null;
  append_description?: string | null;
  due_date?: string | null;
  start_date?: string | null;
  priority?: Card["priority"] | null;
  archived?: boolean | null;
  due_complete?: boolean | null;
  tag_ids?: string[] | null;
  assignees?: CardAssignee[] | null;
  checklist_edits?: Array<{ operation: "add" | "update" | "remove"; task_id: string | null;
    name: string | null; finished: boolean | null; checklist_id: string | null }>;
  place_edits?: AgentPlaceEdit[];
};

function editCardFromAgent(card: Card, update: AgentCardUpdate) {
  const title = typeof update.title === "string" ? update.title.trim().slice(0, 500) : "";
  let edited = false;
  if (title && title !== "---" && title !== card.name) {
    card.name = title;
    edited = true;
  }
  const description = typeof update.description === "string" ? update.description : null;
  const addition = typeof update.append_description === "string" ? update.append_description.trim() : "";
  if (description !== null || addition) {
    // The rich-text editor stores HTML. Encode the agent's plain text before storing it.
    const element = document.createElement("p");
    element.textContent = (description ?? addition).slice(0, 6000);
    const html = element.innerHTML.replace(/\r?\n/g, "<br>");
    const next = description !== null
      ? (html ? `<p>${html}</p>` : "")
      : `${card.description ?? ""}<p>${html}</p>`;
    if (next !== card.description) {
      card.description = next;
      edited = true;
    }
  }
  if (typeof update.due_date === "string") {
    const date = update.due_date;
    const utc = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    const valid = utc && Number.isFinite(utc.getTime()) && utc.toISOString().slice(0, 10) === date;
    if (valid || date === "") {
      const dueDate = valid ? new Date(`${date}T23:59:00`).toISOString() : null;
      if (dueDate !== (card.dueDate ?? null)) {
        card.dueDate = dueDate;
        delete card.remindedFor;
        edited = true;
      }
    }
  }
  const start = update.start_date;
  if (typeof start === "string") {
    const utc = /^\d{4}-\d{2}-\d{2}$/.test(start) ? new Date(`${start}T00:00:00Z`) : null;
    if (start === "" || (utc && Number.isFinite(utc.getTime()) && utc.toISOString().slice(0, 10) === start)) {
      const next = start ? new Date(`${start}T00:00:00`).toISOString() : undefined;
      if (next !== card.startDate) { card.startDate = next; edited = true; }
    }
  }
  if (update.priority && ["low", "normal", "high", "urgent"].includes(update.priority) && update.priority !== card.priority) {
    card.priority = update.priority;
    edited = true;
  }
  if (typeof update.archived === "boolean" && Boolean(card.archivedAt) !== update.archived) {
    card.archivedAt = update.archived ? new Date().toISOString() : undefined;
    edited = true;
  }
  if (update.due_complete === false && card.isDueDateCompleted) {
    card.isDueDateCompleted = false;
    edited = true;
  }
  if (Array.isArray(update.assignees) && update.assignees.every((value) => value === "me" || value === "agent")) {
    const next = [...new Set(update.assignees)];
    if (JSON.stringify(next) !== JSON.stringify(cardAssignees(card))) {
      if (next.includes("agent") && !cardAssignees(card).includes("agent")) card.agentAssignedAt = new Date().toISOString();
      if (!next.includes("agent")) delete card.agentAssignedAt;
      card.assignees = next;
      edited = true;
    }
  }
  if (Array.isArray(update.tag_ids)) {
    const tags = update.tag_ids.map((id) => board.value.globalTags?.find((tag) => tag.id === id));
    if (tags.every((tag) => tag !== undefined) &&
        JSON.stringify(tags.map((tag) => tag.id)) !== JSON.stringify((card.tags ?? []).map((tag) => tag.id))) {
      card.tags = tags.map((tag) => ({ ...tag }));
      edited = true;
    }
  }
  for (const change of Array.isArray(update.checklist_edits) ? update.checklist_edits.slice(0, 20) : []) {
    if (!change) continue;
    const name = typeof change.name === "string" ? change.name.trim().slice(0, 500) : "";
    const tasks = (card.tasks ??= []);
    const task = tasks.find((item) => item.id && item.id === change.task_id);
    const checklistId = card.checklists?.find((list) => list.id === change.checklist_id)?.id;
    if (change.operation === "add" && name && !tasks.some((item) => item.name === name && item.checklistId === checklistId)) {
      tasks.push({ id: generateUniqueID(), name, finished: change.finished === true, checklistId });
      edited = true;
    } else if (change.operation === "update" && task) {
      if (name && task.name !== name) { task.name = name; edited = true; }
      if (typeof change.finished === "boolean" && task.finished !== change.finished) {
        task.finished = change.finished;
        edited = true;
      }
      if (checklistId && task.checklistId !== checklistId) { task.checklistId = checklistId; edited = true; }
    } else if (change.operation === "remove" && task) {
      card.tasks = tasks.filter((item) => item !== task);
      edited = true;
    }
  }
  if (edited) recordCardActivity(card, "edited", "Edited by agent request");
  return edited;
}

function editAgentBoard(action: AgentReplyAction | undefined, applied: string[]) {
  const title = typeof action?.boardTitle === "string" ? action.boardTitle.trim().slice(0, 500) : "";
  if (title && title !== board.value.title) {
    board.value.title = title;
    emitter.emit("updateBoardPin", board.value);
    applied.push("Renamed the board.");
  }
  let listsChanged = 0;
  for (const edit of Array.isArray(action?.listEdits) ? action.listEdits.slice(0, 20) : []) {
    if (!edit) continue;
    const list = board.value.columns.find((entry) => entry.id === edit.list_id);
    const name = typeof edit.title === "string" ? edit.title.trim().slice(0, 500) : "";
    if (edit.operation === "create" && name && !board.value.columns.some((entry) => entry.title === name && !entry.archivedAt)) {
      board.value.columns.push({ id: generateUniqueID(), title: name, cards: [] });
    } else if (edit.operation === "rename" && list && name && name !== list.title) {
      list.title = name;
    } else if (edit.operation === "archive" && list && !list.archivedAt) {
      list.archivedAt = new Date().toISOString();
    } else if (edit.operation === "restore" && list?.archivedAt) {
      delete list.archivedAt;
    } else continue;
    listsChanged++;
  }
  if (listsChanged) applied.push(`Updated ${listsChanged} ${listsChanged === 1 ? "list" : "lists"}.`);
}

async function collectAgentReplies() {
  if (!notificationsLoaded || readingReplies) return;
  const boardId = board.value.id;
  readingReplies = true;
  try {
    const replies = await invoke<Array<Omit<CardComment, "author" | "at"> & { cardId: string | null; at?: string; action?: AgentReplyAction }>>("read_agent_replies", { boardId });
    if (!notificationsLoaded || board.value.id !== boardId || !Array.isArray(replies)) return;
    const notices: DeadlineNotification[] = [];
    for (const reply of replies.sort((a, b) => String(a?.at).localeCompare(String(b?.at)))) {
      if (!reply || typeof reply.id !== "string" || typeof reply.text !== "string" ||
          (reply.cardId !== null && typeof reply.cardId !== "string")) continue;
      const boardReply = reply.cardId === null;
      const column = boardReply ? undefined : activeColumns.value.find((item) => item.cards.some((card) => card.id === reply.cardId));
      const card = column?.cards.find((item) => item.id === reply.cardId);
      if (!boardReply && (!card || card.archivedAt)) continue;
      const messages = boardReply ? board.value.agentConversation : card?.comments;
      const alreadyHandled = board.value.handledAgentReplies?.includes(reply.id) || messages?.some((item) => item.id === reply.id ||
        (boardReply && item.author === "agent" && item.inReplyTo === reply.inReplyTo));
      if (alreadyHandled) continue;
      const request = reply.inReplyTo && messages?.find((item) => item.id === reply.inReplyTo && item.request);
      if ((boardReply || reply.inReplyTo) && !request) continue;
      const at = reply.at && Number.isFinite(Date.parse(reply.at)) ? reply.at : new Date().toISOString();
      const applied: string[] = [];
      let before: Board | undefined;
      if (request && !reply.failed) {
        const updates: AgentCardUpdate[] = Array.isArray(reply.action?.updateCards) ? reply.action.updateCards.slice(0, 100)
          : card?.id ? [{ card_id: card.id, complete: reply.action?.complete === true, move_to: reply.action?.moveTo ?? null }] : [];
        const placeEdits = updates.flatMap((update) => Array.isArray(update?.place_edits)
          ? update.place_edits.filter((edit) => edit?.operation === "add") : []).slice(0, 24);
        const resolved = new Map<AgentPlaceEdit, Awaited<ReturnType<typeof resolveAgentPlace>>>();
        for (let index = 0; index < placeEdits.length; index += 6) {
          await Promise.all(placeEdits.slice(index, index + 6).map(async (edit) => {
            resolved.set(edit, await resolveAgentPlace(edit).catch(() => undefined));
          }));
          if (!notificationsLoaded || board.value.id !== boardId) return;
        }
        // The user may edit the board while map places are being resolved.
        const liveMessages = boardReply ? board.value.agentConversation :
          board.value.columns.flatMap((list) => list.cards).find((item) => item.id === reply.cardId)?.comments;
        if (reply.inReplyTo && !liveMessages?.some((item) => item.id === reply.inReplyTo && item.request)) continue;
        before = JSON.parse(boardState(board.value)) as Board;
        if (boardReply) editAgentBoard(reply.action, applied);
        const seen = new Set<string>();
        const unresolved: string[] = [];
        let placesChanged = 0;
        let completedCount = 0;
        let movedCount = 0;
        let editedCount = 0;
        let lastDestination: Column | undefined;
        for (const update of updates) {
          const id = update?.card_id;
          if (typeof id !== "string" || seen.has(id)) continue;
          seen.add(id);
          const source = board.value.columns.find((item) => item.cards.some((entry) =>
            entry.id === id && (!entry.archivedAt || update.archived === false)));
          const subject = source?.cards.find((entry) => entry.id === id);
          if (!source || !subject || subject.name === "---") continue;
          if (editCardFromAgent(subject, update)) editedCount++;
          for (const edit of Array.isArray(update.place_edits) ? update.place_edits.slice(0, 24) : []) {
            if (!edit) continue;
            const result = editAgentPlace(board.value, id, edit, resolved.get(edit), generateUniqueID);
            if (result === "changed") placesChanged++;
            if (result === "unresolved") unresolved.push(String(edit.name || edit.query || subject.name).slice(0, 120));
          }
          const completed = (update.complete === true || update.due_complete === true) && !subject.isDueDateCompleted;
          if (completed) {
            subject.isDueDateCompleted = true;
            recordCardActivity(subject, "complete", "Completed by agent request");
            completedCount++;
          }
          const targetId = update.move_to ?? (completed ? board.value.workflow?.completionDestination : undefined);
          const target = activeColumns.value.find((item) => item.id === targetId);
          if (target && moveBoardCard(source.id, id, board.value, target.id, true)) {
            if (currentlyActiveCardInfo.card?.id === id) currentlyActiveCardInfo.columnId = target.id;
            movedCount++;
            lastDestination = target;
          }
        }
        if (placesChanged) applied.push(`Updated ${placesChanged} map ${placesChanged === 1 ? "pin" : "pins"} on the cards.`);
        if (unresolved.length) applied.push(`Could not apply these map edits: ${[...new Set(unresolved)].slice(0, 12).join("; ")}. For an ambiguous place, provide a more specific name or coordinates.`);
        if (editedCount) applied.push(`Edited ${editedCount} ${editedCount === 1 ? "card" : "cards"}.`);
        if (completedCount) applied.push(`Marked ${completedCount} ${completedCount === 1 ? "card" : "cards"} complete.`);
        if (movedCount) applied.push(`Moved ${movedCount} ${movedCount === 1 ? "card" : "cards"}.`);
        if (lastDestination) {
          const target = lastDestination;
          void nextTick(() => celebrateCardArrival(target));
        }
        for (const draft of Array.isArray(reply.action?.createCards) ? reply.action.createCards.slice(0, 5) : []) {
          const list = activeColumns.value.find((item) => item.id === draft?.list_id);
          const created = list && typeof draft?.title === "string" ? createAgentCard(list, draft.title) : undefined;
          if (created && list) applied.push(`Created ${created.name} in ${list.title}.`);
        }
      }
      const comment: CardComment = {
        id: reply.id, author: "agent", text: reply.text.slice(0, 8000) + (applied.length ? `\n\n${applied.join(" ")}` : ""), at,
        inReplyTo: reply.inReplyTo, failed: reply.failed === true,
      };
      function addReply(target: Board) {
        const recipient = boardReply ? undefined : target.columns.flatMap((list) => list.cards)
          .find((item) => item.id === reply.cardId);
        const destination = boardReply ? (target.agentConversation ??= []) : recipient && (recipient.comments ??= []);
        destination?.push(comment);
      }
      addReply(board.value);
      if (before && applied.length) {
        addReply(before);
        undoHistory.clear();
        lastBoardState = boardState(before);
        (board.value.handledAgentReplies ??= []).push(reply.id);
      }
      await updateStorage(before && applied.length ? "Agent changes" : undefined);
      if (!notificationsLoaded || board.value.id !== boardId) return;
      if (boardReply) {
        notices.push({ id: reply.id, columnId: "", title: "Board agent", dueAt: at, kind: "agent_reply", boardAgent: true, read: false });
      } else if (card && column && !reply.failed) {
        notices.push({ id: reply.id, cardId: card.id, columnId: column.id, title: card.name, dueAt: at, kind: "agent_reply", read: false });
      }
    }
    if (notices.length && board.value.id === boardId) publishNotifications(notices);
    const jobs = await invoke<AgentCardJob[]>("read_agent_card_jobs", { boardId });
    if (!notificationsLoaded || board.value.id !== boardId || !Array.isArray(jobs)) return;
    let processedJobs = false;
    let changedAnotherBoard = false;
    for (const job of jobs) {
      if (!job || Object.hasOwn(board.value.agentJobResults ?? {}, job.id)) continue;
      const result = applyAgentCardJob(job);
      if (!result) continue;
      if (result.status === "done" && result.boardId && result.boardId !== boardId) changedAnotherBoard = true;
      (board.value.agentJobResults ??= {})[job.id] = result;
      processedJobs = true;
    }
    if (processedJobs) {
      await updateStorage(changedAnotherBoard ? undefined : "Agent changes", undefined, true);
      refreshUndoLabels();
    }
  } catch (error) {
    console.warn("Could not read agent replies", error);
  } finally {
    readingReplies = false;
  }
}

function setChecklistCompletion(enabled: boolean) {
  board.value.workflow = { ...board.value.workflow, completeChecklist: enabled };
  updateStorage();
}

function setChecklistDestination(id: string) {
  board.value.workflow = {
    ...board.value.workflow,
    checklistDestination: activeColumns.value.some((column) => column.id === id) ? id : undefined,
  };
  updateStorage();
}

function setCompletionDestination(id: string) {
  board.value.workflow = {
    ...board.value.workflow,
    completionDestination: activeColumns.value.some((column) => column.id === id) ? id : "off",
  };
  updateStorage();
}

function saveLinkedRule(rule: LinkedCardRule) {
  if (!validLinkedCardRule(board.value, rule)) return;
  const existing = board.value.linkedCardRules ?? [];
  const index = existing.findIndex((item) => item.id === rule.id);
  if (index < 0) board.value.linkedCardRules = [...existing, rule];
  else existing.splice(index, 1, rule);
  void updateStorage();
}

function createWorkflowTemplate(template: Card) {
  board.value.cardTemplates = [...(board.value.cardTemplates ?? []), template];
  void updateStorage();
}

function removeLinkedRule(id: string) {
  board.value.linkedCardRules = board.value.linkedCardRules?.filter((rule) => rule.id !== id);
  void updateStorage();
}

function setStartOnArrival(id: string, enabled: boolean) {
  const column = activeColumns.value.find((entry) => entry.id === id);
  if (!column) return;
  column.startDateOnArrival = enabled;
  updateStorage();
}

function moveBoardCard(sourceId: string, cardId: string, destinationBoard: Board, destinationId: string, batch = false, undoGroup?: string) {
  const source = activeColumns.value.find((column) => column.id === sourceId);
  const destination = destinationBoard.columns.find((column) => column.id === destinationId && !column.archivedAt);
  const card = source?.cards.find((item) => item.id === cardId && !item.archivedAt);
  if (!source || !destination || !card || source === destination) return false;

  if (destinationBoard.id !== board.value.id) {
    const destinationMembers = new Set((destinationBoard.trelloMembers ?? []).map(({ id }) => id));
    if (card.trelloMemberIds) card.trelloMemberIds = card.trelloMemberIds.filter((id) => destinationMembers.has(id));
    delete card.projectPageId;
    delete card.parentCardId;
    delete card.blockedBy;
    for (const column of board.value.columns) {
      for (const peer of column.cards) {
        if (peer.parentCardId === cardId) delete peer.parentCardId;
        if (peer.blockedBy?.includes(cardId)) peer.blockedBy = peer.blockedBy.filter((id) => id !== cardId);
      }
    }
    // IDs are local to the destination board. Keep the card's labels and field definitions usable there.
    if (destinationBoard.columns.some((column) => column.cards.some((item) => item.id === card.id))) card.id = generateUniqueID();
    const linkedPlaces = board.value.mapPlaces?.filter((place) => place.cardId === cardId) ?? [];
    if (linkedPlaces.length) {
      board.value.mapPlaces = board.value.mapPlaces?.filter((place) => place.cardId !== cardId);
      destinationBoard.mapPlaces = [...(destinationBoard.mapPlaces ?? []),
        ...linkedPlaces.map((place) => ({ ...place, id: generateUniqueID(), cardId: card.id }))];
    }
    for (const tag of card.tags ?? []) {
      if (!(destinationBoard.globalTags ?? []).some((item) => item.id === tag.id)) {
        (destinationBoard.globalTags ??= []).push({ ...tag });
      }
    }
    for (const field of board.value.customFields ?? []) {
      if (card.fieldValues && field.id in card.fieldValues && !destinationBoard.customFields?.some((item) => item.id === field.id)) {
        (destinationBoard.customFields ??= []).push({ ...field });
      }
    }
    destinationBoard.lastEdited = new Date();
  }

  source.cards = source.cards.filter((item) => item !== card);
  if (destinationBoard.id !== board.value.id && destinationBoard.linkedCardRules?.length) {
    const previous = { columns: destinationBoard.columns.map((column) => ({ ...column })) };
    destination.cards = [card, ...destination.cards];
    createLinkedCards(destinationBoard, previous);
  } else {
    destination.cards = [card, ...destination.cards];
  }
  recordColumnEntry(card, destination);
  recordCardActivity(card, "moved", destination.title);
  applyListArrival(card, destination);
  if (batch) return true;
  const saved = updateStorage(destinationBoard.id === board.value.id ? "Moved card" : undefined, undoGroup);

  if (destinationBoard.id === board.value.id) {
    void nextTick(() => celebrateCardArrival(destination));
  }
  return saved ?? Promise.resolve();
}

function bulkMove(cardIds: string[], destinationId: string) {
  const destination = activeColumns.value.find((column) => column.id === destinationId);
  if (!destination) return;
  const ids = new Set(cardIds);
  const targets = activeColumns.value.flatMap((column) =>
    column.cards.filter((card) => card.id && ids.has(card.id)).map((card) => ({ column, card }))
  );
  let moved = false;
  for (const { column, card } of targets.reverse()) {
    if (card.id && moveBoardCard(column.id, card.id, board.value, destination.id, true)) moved = true;
  }
  if (moved) {
    updateStorage("Moved cards");
    void nextTick(() => celebrateCardArrival(destination));
  }
}

async function moveOpenCard(destinationBoardId: string, destinationId: string) {
  const cardId = currentlyActiveCardInfo.card?.id;
  const sourceBoardId = board.value.id;
  const destinationBoard = boards.value.find((entry) => entry.id === destinationBoardId);
  if (!cardId || !destinationBoard) return;
  const saved = moveBoardCard(currentlyActiveCardInfo.columnId, cardId, destinationBoard, destinationId);
  if (!saved) return;
  closeEditCardModal();
  if (!await saved || destinationBoardId === sourceBoardId) return;
  const movedId = currentlyActiveCardInfo.card?.id;
  if (movedId) {
    try {
      await movePersonalReminder(sourceBoardId, cardId, destinationBoardId, movedId);
    } catch (error) {
      announceUndo("Could not move the card reminder");
      console.warn(error);
      return;
    }
  }
  await router.push({ path: `/kanban/${destinationBoardId}`, query: { card: movedId } });
}

function setChecklists(columnId: string, cardId: string | undefined, checklists: Card["checklists"]) {
  mutateCardData(columnId, cardId, (card) => { card.checklists = checklists; }, "checklist");
}

function convertTaskToCard(columnId: string, cardId: string | undefined, taskId: string) {
  const column = activeColumns.value.find((entry) => entry.id === columnId);
  const original = column?.cards.find((entry) => entry.id === cardId);
  const task = original?.tasks?.find((entry) => entry.id === taskId);
  if (!column || !original || !task) return;
  const due = task.dueDate ? new Date(`${task.dueDate}T23:59:00`) : null;
  const next: Card = {
    id: generateUniqueID(),
    name: task.name,
    dueDate: due && Number.isFinite(due.getTime()) ? due.toISOString() : undefined,
    isDueDateCompleted: task.finished,
  };
  original.tasks = original.tasks?.filter((entry) => entry.id !== taskId);
  recordCardActivity(original, "checklist", `Converted to card: ${task.name}`);
  recordCardActivity(next, "created", "Converted from a checklist item");
  column.cards = [
    ...column.cards.slice(0, column.cards.indexOf(original) + 1),
    next,
    ...column.cards.slice(column.cards.indexOf(original) + 1),
  ];
  updateStorage();
}

const tableSort = ref<"due" | "priority" | null>(null);
const priorities = { low: 1, normal: 2, high: 3, urgent: 4 };

const projectLoggedSeconds = computed(() => board.value.columns.reduce((total, column) =>
  total + column.cards.reduce((subtotal, card) => subtotal + loggedCardSeconds(card), 0), 0));

const matchingRows = computed(() =>
  activeColumns.value.flatMap((column) =>
    filterBoardCards(
      column.cards,
      searchQuery.value,
      boardFilter.value,
      boardTime.value.getTime(),
      blockedIds.value
    )
      .filter((card) => card.name !== "---")
      .map((card) => ({ card, column }))
  )
);
const matchingCardCount = computed(() => matchingRows.value.length);

function sortableDueDate(card: Card) {
  const date = cardDueAt(card);
  return Number.isFinite(date) ? date : Number.MAX_SAFE_INTEGER;
}

const calendarRows = computed(() => activeColumns.value.flatMap((column) =>
  column.cards.filter((card) => !card.archivedAt && card.name !== "---").map((card) => ({ column, card }))
));

const tableRows = computed(() => {
  if (tableSort.value === "due") {
    return [...matchingRows.value].sort(
      (a, b) => sortableDueDate(a.card) - sortableDueDate(b.card)
    );
  }
  if (tableSort.value === "priority") {
    return [...matchingRows.value].sort(
      (a, b) =>
        (b.card.priority ? priorities[b.card.priority] : 0) -
        (a.card.priority ? priorities[a.card.priority] : 0)
    );
  }
  return matchingRows.value;
});

function toggleTableSort(sort: "due" | "priority") {
  tableSort.value = tableSort.value === sort ? null : sort;
}

function formatTableDate(card: Card) {
  const date = cardDueAt(card);
  return Number.isFinite(date) ? new Date(date).toLocaleDateString() : "—";
}

function formatTablePriority(card: Card) {
  return card.priority ? t(`modals.editCard.priorityLevels.${card.priority}`) : "—";
}

function formatTableTasks(card: Card) {
  return card.tasks?.length
    ? `${card.tasks.filter((task) => task.finished).length}/${card.tasks.length}`
    : "—";
}

const exportingChecklist = ref(false);
const checklistPdfStatus = ref("");

async function exportTableChecklist() {
  if (exportingChecklist.value || !tableRows.value.length) return;
  exportingChecklist.value = true;
  checklistPdfStatus.value = "";
  try {
    const title = board.value.title;
    const headers: [string, string, string, string, string] = [
      t("pages.kanban.boardTools.card"), t("pages.kanban.boardTools.column"),
      t("pages.kanban.boardTools.deadline"), t("modals.editCard.priority"), t("modals.editCard.taskTitle"),
    ];
    const rows = tableRows.value.map(({ card, column }) => ({
      cells: [card.name, column.title, formatTableDate(card), formatTablePriority(card), formatTableTasks(card)] as typeof headers,
      completed: Boolean(card.isDueDateCompleted),
    }));
    const name = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().slice(0, 100) || "Board";
    const path = await save({ defaultPath: `${name} checklist.pdf`, filters: [{ name: "PDF checklist", extensions: ["pdf"] }] });
    if (!path) return;
    const { makeTableChecklistPdf } = await import("@/utils/tableChecklistPdf");
    await writeFile(path, await makeTableChecklistPdf(title, headers, rows));
    checklistPdfStatus.value = "Checklist PDF saved.";
  } catch {
    checklistPdfStatus.value = "Could not save the checklist PDF.";
  } finally {
    exportingChecklist.value = false;
  }
}

const boardTitleEditing = ref(false);
const boardTitleInput: Ref<HTMLInputElement | null> = ref(null);

const columnCardAddMode = ref(false);
const columnTitleEditing = ref(false);
const columnEditIndex = ref(0);
const columnZoomLevel = ref(0);
const columnAddToTopButtonEnabled = ref(false);
const columnCardCountEnabled = ref(false);

const bgCustom = computed(() => {
  const path = board.value.background?.src;
  return path ? convertFileSrc(path) : "";
});
const failedWallpaper = ref("");
const showCustomBgModal = ref(false);
const bgImageLoaded = ref(false);
const bgBlur = ref("8px");
const bgBrightness = ref("100%");

const editCardModalVisible = ref(false);

const currentlyActiveCardInfo: {
  card: Card | null;
  columnId: string;
} = reactive({ card: null, columnId: "" });

const removeColumnModalVisible = ref(false);
const archiveCardModalVisible = ref(false);
const deleteBoardModalVisible = ref(false);
const renameBoardModalVisible = ref(false);
const projectDeadlineDialog = ref<HTMLDialogElement>();
const deadlineDraft = ref("");
const deadlineSaving = ref(false);
const deadlineError = ref("");

function openProjectDeadline() {
  deadlineDraft.value = board.value.projectDeadline ?? "";
  deadlineError.value = "";
  projectDeadlineDialog.value?.showModal();
}

async function saveProjectDeadline(date?: string) {
  if (deadlineSaving.value) return;
  const previous = board.value.projectDeadline;
  if (previous === date) {
    projectDeadlineDialog.value?.close();
    return;
  }

  deadlineSaving.value = true;
  deadlineError.value = "";
  const project = board.value;
  project.projectDeadline = date;
  try {
    if (await updateStorage("Project deadline")) {
      projectDeadlineDialog.value?.close();
    } else {
      project.projectDeadline = previous;
      lastBoardState = boardState(project);
      deadlineError.value = "Could not save the deadline. Try again.";
    }
  } finally {
    deadlineSaving.value = false;
  }
}

const editTagModalVisible = ref(false);

const columnRemoveDialog = useConfirmDialog(removeColumnModalVisible);
const cardArchiveDialog = useConfirmDialog(archiveCardModalVisible);

const wallpaperImage = computed(() => {
  const trelloImage = board.value.trelloBackground?.image;
  return (bgCustom.value !== failedWallpaper.value && bgCustom.value) || (trelloImage && /^https:\/\/trello-backgrounds\.s3\.amazonaws\.com\/[a-z0-9_/%.-]+$/i.test(trelloImage)
    ? trelloImage : undefined);
});
function onWallpaperError(event: Event) {
  const source = (event.currentTarget as HTMLImageElement).getAttribute("src");
  if (source && source === bgCustom.value) failedWallpaper.value = source;
}

const cssVars = computed(() => {
  return {
    "--bg-brightness": bgBrightness.value,
    backgroundColor: board.value.trelloBackground?.color,
    "--blur-intensity": bgBlur.value,
  };
});

onMounted(async () => {
  await loadCurrentBoard();
  if (board.value.gitHistory?.openByDefault && !route.query.card && !route.query.list) boardView.value = "git";
  openPaletteView();
  openLinkedCard();
  if (!boards.value.some((entry) => entry.id === board.value.id)) return;
  const savedNotifications = await store.get<BoardNotifications>(
    notificationStorageKey(board.value.id)
  );
  if (savedNotifications) notificationState.value = savedNotifications;
  notificationsLoaded = true;
  void collectAgentReplies();
  replyTimer = setInterval(collectAgentReplies, 4000);
  checkScheduledCards();

  //@ts-expect-error TODO: fix types for column zoom parameter
  const columnZoom: null | number = await store.get("columnZoomLevel");

  if (columnZoom == null) {
    await store.set("columnZoomLevel", 0);
    columnZoomLevel.value = 0;
  } else {
    columnZoomLevel.value = columnZoom;
  }

  columnAddToTopButtonEnabled.value =
    (await store.get("addToTopOfColumnButtonEnabled")) || false;
  columnCardCountEnabled.value =
    (await store.get("displayColumnCardCountEnabled")) || false;

  const pinned = ((await store.get("pins")) as Array<{ id: string }>) || [];
  isPinned.value = !!findObjectById(pinned, board.value.id);

  if (board.value.background) {
    bgBlur.value = board.value.background.blur;
    bgBrightness.value = board.value.background.brightness;
  }
  nextTick(() => (bgImageLoaded.value = true));


  document.addEventListener("keydown", keyDownListener);

  emitter.emit("openKanbanPage");

  columnEditIndex.value =
    board.value.columns.length !== 0 ? board.value.columns.length - 1 : -1;

  emitter.on("columnActionDone", () => {
    columnCardAddMode.value = false;
    columnTitleEditing.value = false;
  });
});

/**
 * Keyboard shortcut handler + utility methods
 */

useEventListener("keydown", undoShortcut);

onBeforeUnmount(async () => {
  clearTimeout(undoTimer);
  notificationsLoaded = false;
  clearInterval(replyTimer);
  document.removeEventListener("keydown", keyDownListener);
  emitter.emit("closeKanbanPage");

  emitter.off("columnActionDone");
});

/**
 * Loads board: loads board from storage and sets it as the current board. (can be extended with custom storage functionality later on)
 */
const loadCurrentBoard = async () => {
  boards.value = (await store.get("boards")) || [];

  const savedBoard = boards.value.find((entry) => entry.id === route.params.id);
  if (!savedBoard) {
    console.error("Could not resolve board!");
    router.push("/");
    return;
  }
  board.value = savedBoard;
  lastBoardState = boardState(savedBoard);
  const workflow = savedBoard.workflow;
  const migratedCompletionRule = Boolean(workflow?.completeChecklist && workflow.checklistDestination && workflow.completionDestination === undefined);
  if (workflow && migratedCompletionRule) workflow.completionDestination = workflow.checklistDestination;
  let assignedId = false;
  for (const tag of savedBoard.globalTags ?? []) {
    if (!tag.id) {
      tag.id = generateUniqueID();
      assignedId = true;
    }
  }
  for (const column of savedBoard.columns) {
    for (const card of column.cards) {
      if (!card.id) {
        card.id = generateUniqueID();
        assignedId = true;
      }
    }
  }
  const tagsRepaired = synchronizeBoardTags(savedBoard);
  if (assignedId || tagsRepaired || migratedCompletionRule) updateStorage();
};

enum shortcutKeys {
  "ArrowLeft",
  "ArrowRight",
  "b",
  "d",
  "n",
  "t",
  "h",
  "l",
  "+",
  "-",
}

const setColumnEditIndex = (columnIndex: number, eventType: string) => {
  columnEditIndex.value = columnIndex;

  switch (eventType) {
    case "card-add":
      columnCardAddMode.value = true;
      break;

    case "title-edit":
      columnTitleEditing.value = true;
      break;

    default:
      break;
  }
};

const increaseZoomLevel = () => {
  if (columnZoomLevel.value + 1 > 2) return;
  columnZoomLevel.value++;
  store.set("columnZoomLevel", columnZoomLevel.value);
};

const decreaseZoomLevel = () => {
  if (columnZoomLevel.value - 1 < -1) return;
  columnZoomLevel.value--;
  store.set("columnZoomLevel", columnZoomLevel.value);
};

const keyDownListener = (e: KeyboardEvent) => {
  if (editCardModalVisible.value || boardView.value !== "board") return;

  const controlOrMetaPressed: boolean = e.ctrlKey || e.metaKey;
  const controlIsOnlyKeyPressed: boolean =
    e.key == "Control" && e.location == 1;
  const metaIsOnlyKeyPressed: boolean = e.key == "Meta";

  // Disable reloads to prevent unintended data loss
  if (e.key === "F5" || (controlOrMetaPressed && e.key === "R")) {
    e.preventDefault();
  }

  // All shortcuts need control as a required key, but we don't want only control to trigger something
  if (!controlOrMetaPressed || controlIsOnlyKeyPressed || metaIsOnlyKeyPressed)
    return;

  // We do not want to override any shortcuts except the ones we mapped in the app
  if (!Object.keys(shortcutKeys).includes(e.key)) return;

  // Arrow key left to decrease
  if ((e.key === "ArrowLeft" || e.key === "h") && e.altKey) {
    if (columnEditIndex.value === 0 && activeColumns.value.length !== 0) {
      columnEditIndex.value = activeColumns.value.length - 1;
    } else {
      columnEditIndex.value--;
    }
  }

  // Arrow key right to increase
  if ((e.key === "ArrowRight" || e.key === "l") && e.altKey) {
    if (
      columnEditIndex.value == activeColumns.value.length - 1 &&
      activeColumns.value.length !== 0
    ) {
      columnEditIndex.value = 0;
    } else {
      columnEditIndex.value++;
    }
  }

  // Ctrl + B for new board
  if (e.key === "b") {
    addColumn();
    scrollView();
    return;
  }

  if (e.key === "+") {
    increaseZoomLevel();
  }

  if (e.key === "-") {
    decreaseZoomLevel();
  }

  const columnID =
    activeColumns.value.length !== 0 &&
    activeColumns.value[columnEditIndex.value]
      ? activeColumns.value[columnEditIndex.value].id
      : "-1";

  if (columnID === "-1") return; // Guard clause to prevent impossible actions

  // ctrl + d for deleting the last column
  if (e.key === "d") {
    columnEditIndex.value =
      activeColumns.value.length !== 0 ? activeColumns.value.length - 1 : -1;
    const lastColumnID = activeColumns.value[columnEditIndex.value].id;

    openColumnRemoveDialog(lastColumnID);
    return;
  }

  // ctrl + t for enabling title editing for the last column
  if (e.key === "t" || (columnTitleEditing.value === true && e.altKey)) {
    columnTitleEditing.value = true;
    emitter.emit("enableColumnTitleEditing", columnID);
    return;
  }

  // ctrl + n for new card in the last column
  if (e.key === "n" || (columnCardAddMode.value === true && e.altKey)) {
    columnCardAddMode.value = true;
    emitter.emit("enableColumnCardAddMode", columnID);
    return;
  }
};

/**
 * Utility methods for drag and drop and misc.
 */

const scrollView = () => {
  const columns = document.getElementsByClassName("kanban-column");
  if (!columns || columns.length === 0) return;

  columns[columns.length - 1].scrollIntoView({
    behavior: "smooth",
    inline: "end",
  });
};

const onDrop = (dropResult: object) => {
  const moved = applyDrag(activeColumns.value, dropResult);
  board.value.columns = [
    ...moved,
    ...board.value.columns.filter((column) => column.archivedAt),
  ];
  updateStorage("Moved list");
};

/**
 * Kanban card utility methods for editing, deleting, etc.
 */

type CardMutateFunction = (card: Card) => void;

const mutateCardData = (
  columnId: string,
  cardId: string | undefined,
  mutateCard: CardMutateFunction,
  action?: string,
  detail?: string
) => {
  const column = findObjectById<Column>(board.value.columns, columnId);
  if (!column) {
    console.error(`Column with ID ${columnId} not found`);
    return;
  }
  if (column.cards.length === 0) {
    console.error(`No cards in column with ID ${columnId}`);
    return;
  }

  if (!cardId) {
    console.error(`Card ID is undefined`);
    return;
  }

  const card = findObjectById<Card>(column.cards, cardId);
  if (!card) {
    console.error(`Card with ID ${cardId} not found`);
    return;
  }

  const before = action ? JSON.stringify(card) : "";
  mutateCard(card);
  if (action) {
    if (JSON.stringify(card) === before) return;
    recordCardActivity(card, action, detail);
  }
  const label = action === "complete" ? "Completed card" :
    action === "reopened" ? "Reopened card" : action === "archived" ? "Archived card" :
    action === "schedule" ? "Changed time block" : undefined;
  updateColumnProperties(column, label, action === "complete" ? `complete:${cardId}` : undefined);
};

const setCardTitle = (
  columnId: string,
  cardId: string | undefined,
  title: string
) => {
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      card.name = title;
    },
    "title"
  );
};

const setCardDescription = (
  columnId: string,
  cardId: string | undefined,
  description: string
) => {
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      card.description = description;
    },
    "description"
  );
};

const setCardColor = (
  columnId: string,
  cardId: string | undefined,
  color: string
) => {
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      card.color = color;
    },
    "color"
  );
};

const setCardTasks = (
  columnId: string,
  cardId: string | undefined,
  tasks: Card["tasks"],
  checkedItem = false
) => {
  const existing = activeColumns.value.find((column) => column.id === columnId)?.cards.find((card) => card.id === cardId);
  const justFinished = checkedItem && Boolean(tasks?.length) &&
    tasks?.every((task) => task.finished) && existing?.tasks?.some((task) => !task.finished);
  mutateCardData(columnId, cardId, (card) => {
    card.tasks = tasks;
    if (justFinished && board.value.workflow?.completeChecklist && !card.isDueDateCompleted) {
      card.isDueDateCompleted = true;
      recordCardActivity(card, "complete", "Completed by workflow rule");
    }
  }, "checklist");
  const destination = board.value.workflow?.checklistDestination ??
    (board.value.workflow?.completeChecklist ? board.value.workflow.completionDestination : undefined);
  if (justFinished && cardId && destination &&
    moveBoardCard(columnId, cardId, board.value, destination)) {
    closeEditCardModal();
  }
};

const setCardPlanning = (
  columnId: string,
  cardId: string | undefined,
  planning: Pick<Card, "priority" | "startDate">
) => {
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      card.priority = planning.priority;
      card.startDate = planning.startDate;
    },
    "planning"
  );
};

const setCardDueDate = (
  columnId: string,
  cardId: string | undefined,
  dueDate: Date | null,
  isCounterRelative: boolean,
  isCompleted: boolean
) => {
  const existing = board.value.columns
    .find((entry) => entry.id === columnId)
    ?.cards.find((card) => card.id === cardId);
  const completionChanged =
    Boolean(existing?.isDueDateCompleted) !== isCompleted;
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      card.dueDate = dueDate;
      card.isDueDateCounterRelative = isCounterRelative;
      card.isDueDateCompleted = isCompleted;
    },
    completionChanged ? (isCompleted ? "complete" : "reopened") : "deadline"
  );
  const destination = board.value.workflow?.completionDestination;
  if (existing && cardId && isCompleted && completionChanged && destination &&
      moveBoardCard(columnId, cardId, board.value, destination, false, `complete:${cardId}`)) {
    closeEditCardModal();
  }
};

const setCardTags = (
  columnId: string,
  cardId: string | undefined,
  tags: Array<Tag>
) => {
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      card.tags = tags;
    },
    "tags"
  );
};

const addGlobalTag = (tag: Tag) => {
  const globalTags = board.value.globalTags || [];
  if (globalTags.some((el) => el.text === tag.text)) {
    return;
  }

  if (!board.value.globalTags) {
    board.value.globalTags = [];
  }
  board.value.globalTags.push(tag);

  updateStorage();
};

const removeTag = (tagId: string) => {
  const globalTags = board.value.globalTags || [];
  const index = globalTags.findIndex((el) => el.id === tagId);

  if (index !== -1) {
    board.value.globalTags?.splice(index, 1);
  }
};

function synchronizeBoardTags(target: Board) {
  const global = target.globalTags ?? [];
  const cards = [...target.columns.flatMap((column) => column.cards), ...(target.cardTemplates ?? [])];
  let changed = false;
  for (const tag of global) {
    const style = tagStyle(tag);
    if (tag.style !== style) {
      tag.style = style;
      changed = true;
    }
  }
  for (const card of cards) {
    for (const tag of card.tags ?? []) {
      const current = global.find((item) => tag.id ? item.id === tag.id : item.text === tag.text);
      const color = current ? tagColor(current) : tagColor(tag);
      const style = current ? tagStyle(current) : tagStyle(tag);
      const text = current?.text ?? tag.text;
      const id = current?.id ?? tag.id;
      if (tag.color === color && tag.style === style && tag.text === text && tag.id === id) continue;
      Object.assign(tag, { color, style, text, id });
      changed = true;
    }
  }
  return changed;
}

const setTagColor = (tagId: string | undefined, color: string) => {
  const tag = board.value.globalTags?.find((item) => item.id === tagId);
  if (!tag || !/^#[\da-f]{6}$/i.test(color)) return;
  tag.color = color;
  synchronizeBoardTags(board.value);
  updateStorage();
};

const updateTagName = (tagId: string, newName: string) => {
  const tag = board.value.globalTags?.find((item) => item.id === tagId);
  if (!tag) return;
  tag.text = newName;
  synchronizeBoardTags(board.value);
  updateStorage();
};

type CardDetails = Partial<
  Pick<Card, "timeBlock" | "timeEntries" | "timerStartedAt" | "attachments" | "fieldValues" | "repeat" | "reminderMinutes" | "trelloCoverRequest" | "trelloDelete">
>;

function setCardDetails(
  columnId: string,
  cardId: string | undefined,
  patch: CardDetails,
  action: string,
  detail?: string
) {
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      Object.assign(card, patch);
      if ("reminderMinutes" in patch) card.remindedFor = undefined;
    },
    action,
    detail
  );
}

function archiveCard(columnId: string, cardId?: string) {
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      card.archivedAt ??= new Date().toISOString();
    },
    "archived"
  );
  closeEditCardModal();
}

function restoreCard(columnId: string, cardId?: string) {
  const column = board.value.columns.find((entry) => entry.id === columnId);
  if (!column || !cardId) return;
  delete column.archivedAt;
  mutateCardData(
    columnId,
    cardId,
    (card) => {
      delete card.archivedAt;
    },
    "restored"
  );
}

function deleteArchivedItem(columnId: string, cardId?: string) {
  const target = { boardId: board.value.id, columnId, cardId };
  const retained = removeFromBoardArchive(board.value, target);
  if (retained === board.value) return;
  board.value.columns = retained.columns;
  void updateStorage(undefined, undefined, false, target);
}

watch(boardTime, (now) => {
  const retained = pruneBoardArchive(board.value, now.getTime());
  if (retained === board.value) return;
  board.value.columns = retained.columns;
  void updateStorage();
});

function archiveList(columnId: string) {
  const column = activeColumns.value.find((entry) => entry.id === columnId);
  if (!column) return;
  column.archivedAt = new Date().toISOString();
  columnEditIndex.value = 0;
  updateStorage();
}

function restoreList(columnId: string) {
  const column = board.value.columns.find((entry) => entry.id === columnId);
  if (!column) return;
  delete column.archivedAt;
  updateStorage();
}

function saveTemplate(card: Card) {
  const template = instantiateCard(card, "template");
  template.activity = undefined;
  board.value.cardTemplates = [...(board.value.cardTemplates || []), template];
  updateStorage();
  closeEditCardModal();
  boardView.value = "templates";
}

function useTemplate(template: Card, columnId: string) {
  const column = activeColumns.value.find((entry) => entry.id === columnId);
  if (!column) return;
  const card = instantiateCard(template, "template");
  column.cards.push(card);
  updateStorage();
  boardView.value = "board";
  openEditCardModal(column.id, card);
}

function removeTemplate(cardId?: string) {
  if (!cardId) return;
  board.value.cardTemplates = board.value.cardTemplates?.filter(
    (template) => template.id !== cardId
  );
  updateStorage();
}

function addField(name: string, kind: CustomField["kind"]) {
  board.value.customFields = [
    ...(board.value.customFields || []),
    { id: generateUniqueID(), name, kind },
  ];
  updateStorage();
}

function renameField(id: string, name: string) {
  const field = board.value.customFields?.find((entry) => entry.id === id);
  if (!field) return;
  field.name = name;
  updateStorage();
}

function toggleField(id: string) {
  const field = board.value.customFields?.find((entry) => entry.id === id);
  if (!field) return;
  field.hidden = !field.hidden;
  updateStorage();
}

function saveNotifications() {
  void store
    .set(notificationStorageKey(board.value.id), notificationState.value)
    .then(() => store.save())
    .catch(console.warn);
}

function setDefaultReminder(value: string) {
  if (!deadlineReminderOptions.some((option) => option.value === value)) return;
  notificationState.value.defaultReminder = value;
  saveNotifications();
  checkScheduledCards();
}

function setDesktopAlerts(enabled: boolean) {
  notificationState.value.desktop = enabled;
  saveNotifications();
}

function markNotificationsRead() {
  for (const entry of notificationState.value.inbox) entry.read = true;
  saveNotifications();
}

function openNotification(entry: DeadlineNotification) {
  entry.read = true;
  saveNotifications();

  if (entry.boardAgent) {
    boardAgentOpen.value = true;
    return;
  }
  const preferred = board.value.columns.find((column) => column.id === entry.columnId);
  const knownColumn = entry.cardId
    ? board.value.columns.find((column) => column.cards.some((card) => card.id === entry.cardId))
    : preferred;
  const card = knownColumn?.cards.find((card) =>
    entry.cardId ? card.id === entry.cardId : card.name === entry.title && card.dueDate === entry.dueAt
  );
  if (knownColumn && card) openEditCardModal(knownColumn.id, card);
}

function checkScheduledCards() {
  if (!notificationsLoaded) return;
  const state = notificationState.value;
  const { reminders, changed } = runScheduledCards(
    board.value.columns,
    Date.now(),
    state.defaultReminder === "off" ? undefined : Number(state.defaultReminder)
  );
  const mine = reminders.filter((reminder) => {
    const column = activeColumns.value.find((item) => item.id === reminder.columnId);
    const card = column?.cards.find((item) => item.id === reminder.cardId);
    return card && cardAssignees(card).includes("me");
  });
  if (changed) updateStorage();
  publishNotifications(mine);
}

function publishNotifications(entries: DeadlineNotification[]) {
  const state = notificationState.value;
  const fresh = entries.filter((entry) => !state.inbox.some((saved) => saved.id === entry.id));
  if (!fresh.length) return;
  state.inbox = [...fresh.slice().reverse(), ...state.inbox];
  saveNotifications();
  if (!state.desktop) return;
  for (const entry of fresh) {
    invoke("card_deadline_notice", {
      title: entry.title,
      message: entry.kind === "agent_reply"
        ? `${board.value.agentName || "ChatGPT"} ${entry.boardAgent ? "replied to your board request" : "left a comment"}`
        : `Deadline: ${new Date(entry.dueAt).toLocaleString()}`,
    }).catch(console.warn);
  }
}

watch(boardTime, checkScheduledCards);

// Kanban card modal
const openEditCardModal = (columnId: string, el: Card) => {
  showCardLinks.value = false;
  currentlyActiveCardInfo.columnId = columnId;
  currentlyActiveCardInfo.card = el;

  editCardModalVisible.value = true;
  draggingEnabled.value = false;
};

function openLinkedCard() {
  const { card: id, list, index } = route.query;
  if (typeof id === "string") {
    const column = activeColumns.value.find((entry) => entry.cards.some((card) => card.id === id && !card.archivedAt));
    const card = column?.cards.find((entry) => entry.id === id);
    if (column && card) openEditCardModal(column.id, card);
  } else if (typeof list === "string" && typeof index === "string" && /^\d+$/.test(index)) {
    const column = activeColumns.value.find((entry) => entry.id === list);
    const card = column?.cards[Number(index)];
    if (column && card && !card.archivedAt && card.name !== "---") openEditCardModal(column.id, card);
  }
}
function openPaletteView() {
  if (!route.query.palette || route.query.card || route.query.list) return;
  if (editCardModalVisible.value) closeEditCardModal();
  const view = route.query.view;
  boardFilter.value = view === "ready" ? "ready" : "all";
  searchQuery.value = "";
  boardView.value = view === "calendar" || view === "table" || (view === "map" && board.value.mapEnabled) ? view : "board";
}
watch(() => route.query, () => {
  openPaletteView();
  openLinkedCard();
});

const closeEditCardModal = () => {
  editCardModalVisible.value = false;
  draggingEnabled.value = true;
  emitter.emit("columnDraggingOn");
};

const confirmCardArchive = async (columnId: string, cardId: string) => {
  const card = board.value.columns.find((column) => column.id === columnId)
    ?.cards.find((entry) => entry.id === cardId);
  if (!card || card.archivedAt) return;

  emitter.emit("openModalWithCustomDescription", {
    description: t("components.kanban.card.archiveCardConfirmation", {
      cardName: card.name,
    }),
  });

  const { isCanceled } = await cardArchiveDialog.reveal();
  if (!isCanceled) archiveCard(columnId, cardId);

  draggingEnabled.value = true;
  emitter.emit("columnDraggingOn");
};

/**
 * Utility methods for creating, deleting and updating columns
 * Also includes methods to open modals which are used
 */

const addColumn = () => {
  const column = {
    cards: [],
    id: generateUniqueID(),
    title: "New Column",
  };

  board.value.columns.push(column);
  columnEditIndex.value++;
  updateStorage();
};

const openColumnRemoveDialog = async (columnID: string) => {
  const column = board.value.columns.filter((obj: Column) => {
    return obj.id === columnID;
  })[0];
  emitter.emit("openModalWithCustomDescription", {
    description: t("components.kanban.column.deleteColumnConfirmation", {
      columnName: column.title,
    }),
  });

  const { isCanceled } = await columnRemoveDialog.reveal();
  if (!isCanceled) {
    removeColumn(columnID);
  }

  draggingEnabled.value = true;
  emitter.emit("columnDraggingOn");
};

const removeColumn = (columnID: string) => {
  const column = board.value.columns.filter((obj: Column) => {
    return obj.id === columnID;
  })[0];

  // TODO: check if using an index instead of the ID is an issue here
  const columnIndex = board.value.columns.indexOf(column);
  board.value.columns.splice(columnIndex, 1);
  columnEditIndex.value--;
  updateStorage();
};

const updateColumnProperties = (columnObj: Column, label?: string, group?: string) => {
  const boardSaved: Board = board.value;
  const column = boardSaved.columns.filter((obj: Column) => {
    return obj.id === columnObj.id;
  })[0];

  // TODO: check if using an index instead of the ID is an issue here
  const columnIndex = boardSaved.columns.indexOf(column);
  if (columnIndex < 0) return;
  Object.assign(boardSaved.columns[columnIndex], columnObj);

  board.value = boardSaved;
  updateStorage(label, group);
};

/**
 * Main method for updating the persistent storage, overrides old board with new one and saves to tauri store
 */
const mapFocusPlace = ref<{ id: string }>();
const currentCardPlaces = computed(() => {
  const cardId = currentlyActiveCardInfo.card?.id;
  return cardId ? (board.value.mapPlaces ?? []).filter((place) => place.cardId === cardId) : [];
});

function pinCardPlace(match: PlaceMatch) {
  const cardId = currentlyActiveCardInfo.card?.id;
  if (!cardId) return;
  if (currentCardPlaces.value.some((place) =>
    place.name === match.name && place.lat === match.lat && place.lng === match.lng)) return;
  board.value.mapEnabled = true;
  saveBoardPlaces([...(board.value.mapPlaces ?? []), {
    id: generateUniqueID(), name: match.name, lat: match.lat, lng: match.lng, cardId,
  }]);
}

function showBoardPlace(id: string) {
  if (!board.value.mapPlaces?.some((place) => place.id === id)) return;
  if (!board.value.mapEnabled) {
    board.value.mapEnabled = true;
    void updateStorage();
  }
  mapFocusPlace.value = { id };
  boardView.value = "map";
}

function toggleBoardMap() {
  mapFocusPlace.value = undefined;
  board.value.mapEnabled = !board.value.mapEnabled;
  if (board.value.mapEnabled) boardView.value = "map";
  else if (boardView.value === "map") boardView.value = "board";
  void updateStorage();
}

const routeCardIds = computed(() => board.value.columns.flatMap((column) =>
  column.cards.flatMap((card) => card.id ? [card.id] : [])
));

function saveGpxImport({ places, routes }: { places: BoardPlace[]; routes: BoardRoute[] }) {
  board.value.mapPlaces = [...(board.value.mapPlaces ?? []), ...places];
  board.value.mapRoutes = [...(board.value.mapRoutes ?? []), ...routes];
  void updateStorage();
}

function saveBoardRoute(route: BoardRoute) {
  const routes = board.value.mapRoutes ?? [];
  const exists = routes.some((entry) => entry.id === route.id);
  board.value.mapRoutes = exists ? routes.map((entry) => entry.id === route.id ? route : entry) : [...routes, route];
  void updateStorage();
}

function createRouteCards(routeId: string, columnId: string) {
  const route = board.value.mapRoutes?.find((entry) => entry.id === routeId);
  const column = activeColumns.value.find((entry) => entry.id === columnId);
  if (!route || !column) return;

  const knownIds = new Set(routeCardIds.value);
  const places = [...(board.value.mapPlaces ?? [])];
  const cards: Card[] = [];
  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const stops = route.stops.map((stop, index) => {
    const place = places.find((entry) => entry.id === stop.placeId);
    const linkedId = [stop.cardId, place?.cardId].find((id) => id && knownIds.has(id));
    if (linkedId) return { ...stop, cardId: linkedId };

    const cardId = generateUniqueID();
    const leg = index > 0 ? route.estimate?.legs[index - 1] : undefined;
    const travel = leg
      ? `<p>${routeModeLabel[route.mode]} from ${escape(route.stops[index - 1].name)}: ${formatRouteDistance(leg.distance)}, about ${formatRouteDuration(leg.duration)}.</p>`
      : "";
    cards.push({
      id: cardId,
      name: stop.name,
      description: `<p>Stop ${index + 1} of ${route.stops.length} on ${escape(route.name)}.</p>${travel}`,
    });
    if (place && !place.cardId) {
      places[places.indexOf(place)] = { ...place, cardId };
    } else {
      places.push({ id: generateUniqueID(), name: stop.name, lat: stop.lat, lng: stop.lng, cardId });
    }
    return { ...stop, cardId };
  });
  if (!cards.length) return;
  column.cards = [...column.cards, ...cards];
  board.value.mapPlaces = places;
  saveBoardRoute({ ...route, stops });
}

function saveBoardPlaces(places: NonNullable<Board["mapPlaces"]>) {
  board.value.mapPlaces = places;
  void updateStorage();
}

function setGitHistory(settings: Board["gitHistory"]) {
  board.value.gitHistory = settings;
  void updateStorage();
}

async function commitTrelloBoard(next: Board) {
  const saved = await store.get<Board[]>("boards") ?? [];
  const index = saved.findIndex((entry) => entry.id === next.id);
  if (index < 0 || board.value.id !== next.id ||
      JSON.stringify(saved[index]) !== JSON.stringify(board.value)) {
    throw new Error("Brewlane changed while syncing. Wait for the next check.");
  }
  next = pruneBoardArchive(next);
  createLinkedCards(next, board.value);
  recordBoardColumnChanges(next, board.value);
  next.lastEdited = new Date().toISOString();
  saved[index] = next;
  await store.writeBoards(saved, { checkpoint: true });
  undoHistory.clear();
  lastBoardState = boardState(next);
  refreshUndoLabels();
  boards.value = saved;
  board.value = next;
}

const updateStorage = (
  label?: string, group?: string, checkpoint = label === "Agent changes", archiveDeletion?: ArchiveDeletion,
) => {
  const index = boards.value.findIndex((entry) => entry.id === board.value.id);
  if (index < 0) return;
  if (lastBoardState) {
    const previous = JSON.parse(lastBoardState) as Board;
    if (board.value.linkedCardRules?.length) createLinkedCards(board.value, previous);
    recordBoardColumnChanges(board.value, previous);
  }
  const next = boardState(board.value);
  if (next !== lastBoardState) {
    if (label && lastBoardState) {
      undoHistory.record(lastBoardState, next, label, group);
      announceUndo(label);
    } else {
      undoHistory.clear();
      undoStatus.value = "";
    }
    refreshUndoLabels();
  }
  lastBoardState = next;
  board.value.lastEdited = new Date();
  boards.value[index] = board.value;
  return store.writeBoards(boards.value, { checkpoint, archiveDeletion }).then(() => true).catch((error: unknown) => {
    undoHistory.clear();
    refreshUndoLabels();
    announceUndo("Could not save board changes");
    console.warn(error);
    return false;
  });
};

/**
 * Utility methods for altering board (delete, export, etc.)
 */

const exportBoardToJson = async () => {
  const filePath = await save({
    defaultPath: `./${new Date().toISOString().slice(0, 10)}_brewlane_board_${board.value.id}_export.json`,
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    title: "Select file to export data to",
  });

  const fileContents = JSON.stringify(board.value, null, 2);

  if (filePath == null) return;
  await writeTextFile(filePath, fileContents);
};

const renameBoardModal = (index: number) => {
  const selectedBoard = boards.value[index];
  if (selectedBoard == null) {
    return console.error("Could not find board with index: ", index);
  }

  emitter.emit("openBoardRenameModal", { board: selectedBoard, index: index });
  renameBoardModalVisible.value = true;
};

const renameBoard = (index: number, name: string) => {
  if (boards.value[index] == null) {
    return console.error("Could not find board with index: ", index);
  }

  boards.value[index].title = name;
  boards.value[index].lastEdited = new Date();
  store.set("boards", boards.value);

  // update board pin (to reflect new name)
  emitter.emit("updateBoardPin", boards.value[index]);
};

const duplicateBoard = () => {
  const newBoard = JSON.parse(JSON.stringify(board.value));
  newBoard.id = generateUniqueID();
  newBoard.title = newBoard.title + " (duplicate)";
  boards.value.push(newBoard);
  store.set("boards", boards.value);

  router.push("/");
};

const deleteBoardModal = (index: number | undefined) => {
  if (index == undefined)
    return console.error("Undefined board to delete, this should not happen!");

  const selectedBoard = boards.value[index];
  if (selectedBoard == null) {
    return console.error("Could not find board with index: ", index);
  }

  emitter.emit("openBoardDeleteModal", {
    description: t("pages.kanban.deleteBoardConfirmation", {
      boardName: selectedBoard.title,
    }),
    index: index,
  });
  deleteBoardModalVisible.value = true;
};

const deleteBoard = async (boardIndex: number | undefined) => {
  if (!deleteBoardModalVisible.value) return;
  if (boardIndex === -1 || boardIndex == undefined) return;

  // Remove board pin before deleting
  if (isPinned.value) {
    emitter.emit("toggleBoardPin", board.value);
  }

  boards.value.splice(boardIndex, 1);
  store.set("boards", boards.value);

  router.push("/");
};

const enableBoardTitleEditing = () => {
  boardTitleEditing.value = true;
};

const getBoardIndex = () => {
  return boards.value.indexOf(board.value);
};

const toggleBoardPin = () => {
  emitter.emit("toggleBoardPin", board.value);
  isPinned.value = !isPinned.value;
};

/**
 * Board background utilities
 */

function openBackgroundCredit() {
  const url = board.value.background?.photoCredit?.url;
  if (url) invoke("open_card_link", { url }).catch(console.warn);
}

const setBackgroundImage = (img: string) => {
  failedWallpaper.value = "";
  board.value.background = {
    blur: bgBlur.value,
    brightness: bgBrightness.value,
    src: img,
  };
  updateStorage();
};

const resetBackground = () => {
  failedWallpaper.value = "";
  bgBlur.value = "8px";
  bgBrightness.value = "100%";

  delete board.value.background;
  updateStorage();

};

const setBlur = (blurAmount: string) => {
  bgBlur.value = blurAmount;
  if (!board.value.background?.src) return;
  board.value.background = {
    ...board.value.background,
    blur: bgBlur.value,
    brightness: bgBrightness.value,
  };
  updateStorage();
};

const setBrightness = (brightnessAmount: string) => {
  bgBrightness.value = brightnessAmount;
  if (!board.value.background?.src) return;
  board.value.background = {
    ...board.value.background,
    blur: bgBlur.value,
    brightness: bgBrightness.value,
  };
  updateStorage();
};

const getGhostParent = () => {
  return document.getElementById("kanban-cols-container");
};
</script>

<style scoped>
.kanri-structured-workspace {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  height: 100dvh;
  min-width: 0;
  overflow: auto;
  padding: 0.75rem 1rem 1rem;
}

.kanri-project-pane {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overflow-wrap: anywhere;
  padding-bottom: 0.25rem;
}

.kanri-map-content {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 23rem;
}

@media (min-width: 54.001rem) {
  .kanri-map-content {
    flex-basis: 0;
  }
}

.smooth-dnd-container.horizontal {
  display: flex;
  z-index: 1;
}

#kanban-cols-container {
  height: 100vh;
}

.kanri-board-wallpaper {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: clip;
}

.kanri-board-wallpaper img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(var(--blur-intensity)) brightness(var(--bg-brightness));
}
</style>
