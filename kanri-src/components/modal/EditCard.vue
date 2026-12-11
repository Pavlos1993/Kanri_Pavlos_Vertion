<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>, Khusyasy, gitoak -->
<!-- -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
<!--
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
-->

<template>
  <Modal
    :blur-background="false"
    :active="active"
    :animate="false"
    manage-focus
    labelled-by="kanri-card-dialog-title"
    @closeModal="closeEditor"
  >
    <template #content>
      <div
        class="flex h-[40rem] max-h-[calc(100dvh-3rem)] w-[36rem] max-w-[calc(100dvw-5rem)] flex-col pl-2"
      >
        <div class="kanri-card-editor-header mb-4">
          <div class="flex flex-row items-start justify-between gap-3">
            <div
              class="relative -left-8 top-0 flex flex-row items-center gap-2"
            >
              <div @blur="showCustomColorPopup = false">
                <Tooltip direction="top">
                  <template #trigger>
                    <button
                      class="size-7 rounded-full flex items-center justify-center"
                      :aria-label="$t('modals.editCard.colorTitle')"
                      :class="[isCustomColor ? '' : selectedColor]"
                      :style="{
                        'background-color': isCustomColor ? customColor : '',
                      }"
                      @click="showCustomColorPopup = !showCustomColorPopup"
                    >
                      <SwatchIcon
                        :class="[
                          'stroke-2',
                          'size-3.5',
                          isCustomColor ? getContrast(customColor) : '',
                        ]"
                      />
                    </button>
                  </template>

                  <template #content>{{
                    $t("modals.editCard.tooltip")
                  }}</template>
                </Tooltip>
                <div
                  v-if="showCustomColorPopup"
                  v-on-click-outside="() => (showCustomColorPopup = false)"
                >
                  <div
                    class="border-b-bg-primary absolute left-0 top-4 z-10 size-0 border-x-[12px] border-b-[20px] border-x-transparent"
                    @click="showCustomColorPopup = false"
                  />
                  <div
                    class="bg-primary border-elevation-1 absolute -left-4 top-8 z-20 flex flex-col gap-1 rounded-md border p-3"
                  >
                    <h2 class="mb-1 min-w-0 break-words text-lg font-semibold">
                      {{ $t("modals.editCard.colorTitle") }}
                    </h2>
                    <div class="flex w-full flex-row gap-3">
                      <button
                        class="size-7 rounded-full kanri-swatch bg-pink-600 py-1 pl-1.5 pr-1"
                        aria-label="Pink card color"
                        @click="setCardColor(columnID, card?.id, 'bg-pink-600')"
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-pink-600'"
                          class="size-4"
                        />
                      </button>
                      <button
                        class="size-7 rounded-full kanri-swatch bg-red-600 py-1 pl-1.5 pr-1"
                        aria-label="Red card color"
                        @click="setCardColor(columnID, card?.id, 'bg-red-600')"
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-red-600'"
                          class="size-4"
                        />
                      </button>
                      <button
                        class="size-7 rounded-full kanri-swatch bg-orange-600 py-1 pl-1.5 pr-1"
                        aria-label="Orange card color"
                        @click="
                          setCardColor(columnID, card?.id, 'bg-orange-600')
                        "
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-orange-600'"
                          class="size-4"
                        />
                      </button>
                      <button
                        class="size-7 rounded-full kanri-swatch bg-yellow-600 py-1 pl-1.5 pr-1"
                        aria-label="Yellow card color"
                        @click="
                          setCardColor(columnID, card?.id, 'bg-yellow-600')
                        "
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-yellow-600'"
                          class="size-4"
                        />
                      </button>
                      <button
                        class="size-7 rounded-full kanri-swatch bg-green-600 py-1 pl-1.5 pr-1"
                        aria-label="Green card color"
                        @click="
                          setCardColor(columnID, card?.id, 'bg-green-600')
                        "
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-green-600'"
                          class="size-4"
                        />
                      </button>
                      <button
                        class="size-7 rounded-full kanri-swatch bg-teal-600 py-1 pl-1.5 pr-1"
                        aria-label="Teal card color"
                        @click="setCardColor(columnID, card?.id, 'bg-teal-600')"
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-teal-600'"
                          class="size-4"
                        />
                      </button>
                      <button
                        class="size-7 rounded-full kanri-swatch bg-blue-600 py-1 pl-1.5 pr-1"
                        aria-label="Blue card color"
                        @click="setCardColor(columnID, card?.id, 'bg-blue-600')"
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-blue-600'"
                          class="size-4"
                        />
                      </button>
                      <button
                        class="size-7 rounded-full kanri-swatch bg-purple-600 py-1 pl-1.5 pr-1"
                        aria-label="Purple card color"
                        @click="
                          setCardColor(columnID, card?.id, 'bg-purple-600')
                        "
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-purple-600'"
                          class="size-4"
                        />
                      </button>
                      <button
                        class="bg-elevation-2 bg-elevation-3-hover size-7 rounded-full py-1 pl-1.5 pr-1"
                        @click="
                          setCardColor(columnID, card?.id, 'bg-elevation-2')
                        "
                      >
                        <CheckIcon
                          v-if="selectedColor === 'bg-elevation-2'"
                          class="size-4"
                        />
                      </button>
                      <button
                        :class="`h-7 w-7 rounded-full py-1 pl-1.5 pr-1`"
                        :style="{ 'background-color': customColor }"
                        @click="setCardColor(columnID, card?.id, customColor)"
                      >
                        <CheckIcon
                          v-if="isCustomColor"
                          :class="['h-4', 'w-4', getContrast(customColor)]"
                        />
                        <SwatchIcon
                          v-else
                          :class="[
                            'stroke-2',
                            'h-4',
                            'w-4',
                            getContrast(customColor),
                          ]"
                        />
                      </button>
                    </div>
                    <div v-if="isCustomColor">
                      <h3 class="mb-1 mt-2 font-semibold">
                        {{ $t("modals.editCard.colorCustom") }}
                      </h3>
                      <div class="flex w-full flex-row gap-4">
                        <input
                          :value="customColor"
                          @input="updateCustomColor(($event.target as HTMLInputElement).value)"
                          class="w-20"
                          type="color"
                        />
                        <HexColorInput :model-value="customColor" @update:model-value="updateCustomColor" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <h1
                id="kanri-card-dialog-title"
                class="min-w-0 break-words text-2xl font-bold"
              >
                <button
                  v-if="!titleEditing"
                  type="button"
                  class="rounded text-left"
                  @click="enableTitleEditing"
                >
                  {{ title }}
                </button>
                <span v-else class="sr-only">{{ title }}</span>
              </h1>
              <textarea
                v-if="titleEditing"
                ref="titleTextArea"
                v-model="title"
                v-focus
                class="bg-elevation-2 text-normal border-accent-focus pointer-events-auto w-[450px] text-xl border border-transparent focus:border-dotted"
                maxlength="1000"
                type="text"
                @blur="updateTitle"
                @keypress.enter="updateTitle"
              />
            </div>
            <button
              type="button"
              class="text-accent-hover shrink-0 rounded p-1"
              aria-label="Close card"
              @click="closeEditor"
            >
              <XMarkIcon class="size-5" />
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="bg-elevation-2 bg-elevation-3-hover mt-1 flex items-center gap-2 rounded-md px-2 py-1"
              :aria-pressed="isDueDateCompleted"
              @click="toggleCardCompletion"
            >
              <PhCheck
                class="size-5"
                :class="{ 'kanri-success-text': isDueDateCompleted }"
              />
              {{
                $t(
                  isDueDateCompleted
                    ? "modals.editCard.completed"
                    : "modals.editCard.markComplete"
                )
              }}
            </button>
            <VDatePicker
              v-model="dueDate"
              mode="dateTime"
              is24hr
              @update:modelValue="updateDueDate"
            >
              <template #default="{ togglePopover }">
                <button
                  class="bg-elevation-2 bg-elevation-3-hover mt-1 flex items-center justify-center gap-2 rounded-md px-2 py-1"
                  @click="() => togglePopover()"
                >
                  <PhCalendar class="size-5" />
                  <span v-if="dueDate"
                    >{{ $t("modals.editCard.dueDate")
                    }}{{ dateToLocalFormat(dueDate) }}</span
                  >
                  <span v-else>{{ $t("modals.editCard.dateSet") }}</span>
                </button>
              </template>
              <template #footer>
                <div class="w-full px-4 pb-3">
                  <div class="mt-2 flex flex-col gap-2">
                    <div class="flex flex-row items-center gap-6 mb-2">
                      <SwitchRoot
                        v-model:checked="isDueDateCounterRelative"
                        class="bg-elevation-2 bg-accent-checked relative flex h-[24px] w-[42px] cursor-pointer rounded-full shadow-sm focus-within:outline focus-within:outline-black"
                        @update:checked="updateDueDate"
                      >
                        <SwitchThumb
                          class="bg-button-text my-auto block size-[18px] translate-x-0.5 rounded-full shadow-sm transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[19px]"
                        />
                      </SwitchRoot>
                      <p>{{ $t("modals.editCard.countdown") }}</p>
                    </div>

                    <button
                      class="bg-elevation-1 bg-elevation-2-hover flex flex-row items-center justify-center gap-2 rounded-md px-2 py-1"
                      @click="resetDueDate"
                    >
                      <PhTrash class="mt-0.5 size-5" />
                      {{ $t("modals.editCard.dateRemove") }}
                    </button>
                  </div>
                </div>
              </template>
            </VDatePicker>
            <template v-if="active && props.card?.id && props.card.name !== '---'">
              <button v-if="workflowButtons[0]" type="button"
                class="bg-elevation-2 bg-elevation-3-hover mt-1 rounded-md px-2 py-1 disabled:opacity-50"
                :disabled="Boolean(runningWorkflow)"
                :title="`Run workflow: ${workflowButtons[0].name}`"
                @click="runWorkflow(workflowButtons[0].id)">{{ workflowButtons[0].name }}</button>
              <details v-if="workflowButtons.length > 1" class="mt-1">
                <summary class="bg-elevation-2 cursor-pointer rounded-md px-2 py-1">More workflows</summary>
                <div class="mt-1 flex flex-wrap gap-1">
                  <button v-for="button in workflowButtons.slice(1)" :key="button.id" type="button"
                    class="bg-elevation-2 bg-elevation-3-hover rounded-md px-2 py-1 disabled:opacity-50"
                    :disabled="Boolean(runningWorkflow)" @click="runWorkflow(button.id)">{{ button.name }}</button>
                </div>
              </details>
              <button type="button" class="bg-elevation-2 bg-elevation-3-hover mt-1 rounded-md px-2 py-1"
                @click="relationships?.reveal()">Linked cards</button>
              <p v-if="workflowStatus" role="status" class="text-dim-1 w-full text-sm">{{ workflowStatus }}</p>
            </template>
          </div>
        </div>

        <div class="kanri-editor-scroll min-h-0 overflow-y-auto px-1 pb-2 pr-3">
          <div class="mb-4 flex flex-wrap gap-3 pr-6">
            <label class="flex flex-col gap-1 text-sm">
              {{ $t("modals.editCard.startDate") }}
              <input
                v-model="startDate"
                type="date"
                class="bg-elevation-2 rounded-md px-2 py-1 [color-scheme:light_dark]"
                @change="updateCardPlanning"
                @keydown.stop
              />
            </label>
            <fieldset class="min-w-0 text-sm">
              <legend class="mb-1">{{ $t("modals.editCard.priority") }}</legend>
              <div class="flex flex-wrap gap-1">
                <label
                  v-for="level in priorities"
                  :key="level"
                  class="cursor-pointer"
                >
                  <input
                    v-model="priority"
                    class="peer sr-only"
                    name="card-priority"
                    type="radio"
                    :value="level"
                    @change="updateCardPlanning"
                  />
                  <span
                    class="kanri-priority-choice bg-elevation-2 text-normal border-elevation-3 inline-block rounded-md border px-2 py-1"
                  >
                    {{
                      $t(
                        level
                          ? `modals.editCard.priorityLevels.${level}`
                          : "modals.editCard.noPriority"
                      )
                    }}
                  </span>
                </label>
              </div>
            </fieldset>
          </div>
          <div class="flex flex-col pr-6">
            <h2 class="min-w-0 break-words text-lg font-semibold">
              {{ $t("modals.editCard.descriptionTitle") }}
            </h2>
            <KanbanDescriptionEditor
              :key="props.card?.id"
              v-model="description"
              :active="active"
              :attachments="props.card?.attachments"
              @editorBlurred="updateDescription"
              @save-description="updateDescription"
              @attach="attachDescriptionFile"
            />
          </div>
          <div>
            <div class="mb-1 mt-4 flex flex-row items-center gap-2">
              <h2 class="flex min-w-0 items-center gap-2 break-words text-lg font-semibold">
                <PhListChecks class="size-5 shrink-0" aria-hidden="true" />
                {{ $t("modals.editCard.taskTitle") }}
              </h2>
              <span v-if="tasks.length" class="text-dim-1 text-sm">
                {{ getCheckedTaskNumber }}/{{ tasks.length }} ·
                {{ getTaskPercentage }}%
              </span>
              <button
                v-if="getCheckedTaskNumber || hideCheckedTasks"
                type="button"
                class="bg-elevation-2 bg-elevation-3-hover ml-auto mr-6 rounded-md px-2 py-1 text-sm"
                :aria-pressed="hideCheckedTasks"
                @click="hideCheckedTasks = !hideCheckedTasks"
              >
                {{
                  $t(
                    hideCheckedTasks
                      ? "modals.editCard.showChecked"
                      : "modals.editCard.hideChecked"
                  )
                }}
              </button>
            </div>
            <div class="mb-3 flex flex-wrap items-center gap-2">
              <ThemedPicker v-model="selectedChecklist" :options="checklistOptions" label="Active checklist" />
              <form class="flex flex-wrap items-center gap-2" @submit.prevent="addChecklist">
                <input v-model.trim="newChecklistName" type="text" aria-label="New checklist name" placeholder="New checklist name" maxlength="80" class="bg-elevation-2 rounded px-2 py-1 text-sm" />
                <button type="submit" class="bg-elevation-2 bg-elevation-3-hover rounded px-2 py-1 text-sm" :disabled="!newChecklistName">Add checklist</button>
              </form>
              <button v-if="selectedChecklist !== 'default'" type="button" class="bg-elevation-2 bg-elevation-3-hover rounded px-2 py-1 text-sm" @click="removeChecklist">Remove list and keep items</button>
            </div>
            <ProgressRoot
              v-if="tasks.length"
              :key="card?.id"
              :model-value="getTaskPercentage"
              :aria-label="$t('modals.editCard.taskTitle')"
              class="bg-elevation-2 relative mb-4 h-2 w-[96%] overflow-hidden rounded-full"
              style="transform: translateZ(0)"
            >
              <ProgressIndicator
                class="ease-[cubic-bezier(0.65, 0, 0.35, 1)] size-full rounded-full transition-transform duration-[660ms]"
                :class="
                  getTaskPercentage === 100
                    ? 'kanri-success-fill'
                    : 'bg-accent-no-hover'
                "
                :style="`transform: translateX(-${100 - getTaskPercentage}%)`"
              />
            </ProgressRoot>
            <div class="flex w-full flex-col gap-1">
              <div
                v-if="visibleTasks.length"
                class="flex w-full flex-col gap-4 pl-1 pr-6"
              >
                <Container
                  drag-class="cursor-grabbing"
                  drag-handle-selector=".task-drag"
                  lock-axis="y"
                  orientation="vertical"
                  @drop="onTaskDrop"
                >
                  <Draggable
                    v-for="{ task, index } in visibleTasks"
                    :key="task.id"
                    :index="index"
                  >
                    <div
                      class="mb-1 flex w-full flex-row items-center justify-between gap-4"
                    >
                      <div
                        class="flex w-full flex-row items-center justify-start gap-4"
                      >
                        <CheckboxRoot
                          v-model:checked="task.finished"
                          :aria-label="task.name"
                          class="bg-elevation-4 bg-elevation-2-hover border-elevation-5 flex size-5 shrink-0 appearance-none items-center justify-center rounded-[4px] border outline-none"
                          @update:checked="updateCardTasks(true)"
                        >
                          <CheckboxIndicator
                            class="flex size-full items-center justify-center rounded"
                          >
                            <PhCheck
                              weight="bold"
                              class="text-accent-lighter size-4"
                            />
                          </CheckboxIndicator>
                        </CheckboxRoot>
                        <input
                          v-if="
                            taskEditMode && index === currentlyEditingTaskIndex
                          "
                          v-model="currentlyEditingTaskName"
                          v-focus
                          class="bg-elevation-2 border-accent -mx-1.5 w-full rounded-md border-b-2 border-dotted px-1.5 py-0.5 outline-none"
                          type="text"
                          @blur="updateTask(index)"
                          @keypress.enter="updateTask(index)"
                        />
                        <ClickCounter
                          v-else
                          @double-click="enableTaskEditMode(index, task)"
                        >
                          <span
                            class="text-no-overflow-task w-full"
                            :class="{
                              'line-through opacity-60': task.finished,
                              'task-drag': draggingEnabled && !hideCheckedTasks,
                            }"
                            >{{ task.name }}</span
                          >
                        </ClickCounter>
                      </div>
                      <div
                        class="ml-1 flex h-full shrink-0 flex-row items-end gap-1 self-center"
                      >
                        <input
                          v-if="!taskEditMode"
                          type="date"
                          :aria-label="
                            $t('modals.editCard.taskDeadline', {
                              task: task.name,
                            })
                          "
                          :title="
                            $t('modals.editCard.taskDeadline', {
                              task: task.name,
                            })
                          "
                          :value="task.dueDate ?? ''"
                          class="bg-elevation-2 rounded px-1 text-xs [color-scheme:light_dark]"
                          @change="setTaskDeadline(task, $event)"
                          @keydown.stop
                        />
                        <select v-if="props.trelloMembers?.length" :value="task.trelloMemberId ?? ''"
                          class="bg-elevation-2 max-w-24 rounded px-1 text-xs" :aria-label="`Assign ${task.name}`"
                          @change="setTaskMember(task, $event)" @keydown.stop>
                          <option value="">Unassigned</option>
                          <option v-for="member in props.trelloMembers" :key="member.id" :value="member.id">{{ member.fullName }}</option>
                        </select>
                        <button v-if="!taskEditMode && task.id" type="button" class="bg-elevation-2 inline-flex shrink-0 items-center gap-1 rounded px-1 text-xs" :aria-label="`Convert ${task.name} to a card`" @click="emit('convertTask', columnID, props.card?.id, task.id)">
                          <PhArrowSquareOut class="size-3.5" aria-hidden="true" /> To card
                        </button>
                        <button
                          v-if="!taskEditMode"
                          class="shrink-0"
                          @click="enableTaskEditMode(index, task)"
                        >
                          <PhPencilSimple
                            class="text-dim-2 text-accent-hover size-4"
                          />
                        </button>
                        <button
                          v-if="
                            taskEditMode && currentlyEditingTaskIndex === index
                          "
                          class="shrink-0"
                          @click="updateTask(index)"
                        >
                          <PhCheck
                            class="text-dim-2 text-accent-hover size-4"
                          />
                        </button>
                        <button
                          v-if="
                            !(
                              taskEditMode &&
                              currentlyEditingTaskIndex === index
                            )
                          "
                          class="shrink-0"
                          @click="deleteTask(index)"
                        >
                          <XMarkIcon
                            class="text-dim-2 text-accent-hover size-4"
                          />
                        </button>
                      </div>
                    </div>
                  </Draggable>
                </Container>
              </div>
              <textarea
                v-if="taskAddMode"
                ref="newTaskInput"
                v-model="newTaskName"
                v-focus
                class="bg-elevation-2 text-normal border-accent-focus pointer-events-auto w-[96%] rounded-md p-1 text-base border border-transparent focus:border-dotted"
                maxlength="1000"
                :placeholder="$t('modals.editCard.newTaskPlaceholder')"
                rows="2"
                @keydown.enter.exact.prevent="createTask"
              />
              <div v-if="taskAddMode" class="ml-0.5 mt-0.5 flex flex-row gap-4">
                <button
                  class="bg-accent text-buttons rounded-md px-4 py-1"
                  @click="createTask"
                >
                  {{ $t("general.addAction") }}
                </button>
                <button
                  @click="
                    taskAddMode = false;
                    newTaskName = '';
                  "
                >
                  {{ $t("general.cancelAction") }}
                </button>
              </div>
              <button
                v-if="!taskAddMode"
                class="bg-elevation-1 bg-elevation-2-hover mr-8 mt-1 flex h-min w-[96%] cursor-pointer flex-row items-center gap-2 rounded-md py-1 pl-0.5 pr-2"
                @click="enableTaskAddMode"
              >
                <PlusIcon class="text-accent size-6" />
                <span>{{ $t("modals.editCard.taskAdd") }}</span>
              </button>
            </div>
          </div>
          <div class="mt-4 grid gap-4 pr-6">
            <KanbanCardPlaces
              v-if="active && props.card?.id && props.card.name !== '---'"
              :key="`places-${props.card.id}`"
              :places="places"
              :routes="mapRoutes"
              :date="cardVisitDate({ startDate, dueDate: dueDate?.toISOString() })"
              :map-enabled="mapEnabled"
              @add="emit('pinCardPlace', $event)"
              @show="showPlaceOnMap"
            />
            <template v-if="active && props.card?.id && props.card.name !== '---'">
              <KanbanCardRelationships
                ref="relationships"
                :key="`links-${props.card.id}`"
                :card="props.card" :index="relationshipIndex" :blocked="relationshipBlocked"
                :on-link="linkCard" :on-create="createSubcard"
                @open-card="emit('openRelatedCard', $event)"
              />
            </template>
            <KanbanCardCollaboration
              v-if="props.card && props.card.name !== '---'"
              :key="`collaboration-${props.card.id}`"
              :card="props.card"
              :agent-name="props.agentName"
              :team-members="props.trelloMembers"
              :trello-viewer-id="props.trelloViewerId"
              :active="active"
              @assign="emit('assignCard', columnID, props.card?.id, $event)"
              @assign-team="emit('assignTeam', columnID, props.card?.id, $event)"
              @edit-comment="(id, text) => emit('editSyncedComment', columnID, props.card?.id, id, text)"
              @comment="(text, instruction) => emit('commentCard', columnID, props.card?.id, text, instruction)"
            />
            <KanbanCardMove
              v-if="props.card && props.card.name !== '---'"
              :key="`move-${props.card.id}-${columnID}`"
              :boards="props.boards"
              :board-id="props.boardId"
              :column-id="columnID"
              @move="(boardId, listId) => emit('moveCard', boardId, listId)"
            />
            <KanbanCardStatusHistory v-if="props.card?.id && props.card.name !== '---' && currentColumn"
              :key="`status:${props.card.id}`" :card="props.card" :column="currentColumn" />
            <KanbanCardExtras
              :trello-linked="Boolean(props.trelloMembers?.length)"
              v-if="props.card && props.card.name !== '---'"
              :key="props.card.id"
              :card="props.card"
              :board-id="props.boardId"
              :fields="fields"
              @change="
                (patch, action, detail) =>
                  emit(
                    'setCardDetails',
                    columnID,
                    props.card?.id,
                    patch,
                    action,
                    detail
                  )
              "
              @archive="emit('archiveCard', columnID, props.card?.id)"
              @saveTemplate="emit('saveTemplate', props.card)"
            />
          </div>
          <div class="mt-4 flex flex-col pr-6">
            <h2 class="min-w-0 break-words text-lg font-semibold">
              {{ $t("modals.editCard.tagsTitle") }}
            </h2>
            <vue-tags-input
              v-model="tag"
              :tags="tags"
              :autocomplete-items="filteredItems"
              placeholder="Add tag..."
              @tags-changed="updateTags"
              @before-adding-tag="beforeTagAdd"
            />
            <button
              class="bg-elevation-3 mt-2 w-fit rounded-md px-2 py-0.5 text-sm"
              @click="closeModalAndOpenTagEdit"
            >
              {{ $t("modals.editCard.tagsEdit") }}
            </button>
          </div>
        </div>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import type {
  Card,
  CardPriority,
  CustomField,
  Task,
  Tag,
  CardAttachment,
  CardAssignee,
  Board,
} from "@/types/kanban-types";
import type { Ref } from "vue";

import emitter from "@/utils/emitter";
import { cardVisitDate } from "@/utils/placeWeather";
import type { BoardPlace, BoardRoute, CardWorkflowButton, TrelloMember } from "@/types/kanban-types";
import type { CardIndex } from "@/utils/cardRelationships";
import type { PlaceMatch } from "@/utils/placeSearch";
import { tagStyle } from "@/utils/tagColors";
import { PhListChecks, PhArrowSquareOut } from "@phosphor-icons/vue";
import { generateUniqueID } from "@/utils/idGenerator";
import { SwatchIcon } from "@heroicons/vue/24/outline";
import { CheckIcon, PlusIcon, XMarkIcon } from "@heroicons/vue/24/solid";
import {
  PhCalendar,
  PhCheck,
  PhPencilSimple,
  PhTrash,
} from "@phosphor-icons/vue";
import { vOnClickOutside } from "@vueuse/components";
//@ts-expect-error library has no types
import { Container, Draggable } from "vue3-smooth-dnd";
//@ts-expect-error library has no types
import { VueTagsInput } from "@vojtechlanka/vue-tags-input";
import { useSettingsStore } from "@/stores/settings";

const props = defineProps<{
  card: Card | null;
  columnId: string;
  globalTags: Array<Tag>;
  boards: Board[];
  agentName: string;
  boardId: string;
  fields: CustomField[];
  active: boolean;
  mapEnabled: boolean;
  places: BoardPlace[];
  mapRoutes: BoardRoute[];
  trelloMembers?: TrelloMember[];
  trelloViewerId?: string;
  relationshipIndex: CardIndex;
  showCardLinks: boolean;
  relationshipBlocked: boolean;
  linkCard: (kind: string, target: string, remove?: boolean) => string | undefined;
  createSubcard: (title: string) => string | undefined;
  workflowButtons: CardWorkflowButton[];
  runWorkflowButton: (id: string) => Promise<string>;
}>();

const relationships = ref<{ reveal: () => void }>();
watch([() => props.showCardLinks, relationships], ([visible, panel]) => {
  if (visible) panel?.reveal();
}, { flush: "post" });
const runningWorkflow = ref("");
const workflowStatus = ref("");
watch(() => props.card?.id, () => { workflowStatus.value = ""; });

async function runWorkflow(id: string) {
  runningWorkflow.value = id;
  workflowStatus.value = "Running workflow…";
  const cardId = props.card?.id;
  try {
    const result = await props.runWorkflowButton(id);
    if (props.card?.id === cardId) workflowStatus.value = result;
  } finally {
    runningWorkflow.value = "";
  }
}

const emit = defineEmits<{
  (e: "openRelatedCard", id: string): void;
  (e: "closeModal", columnID: string): void;
  (e: "pinCardPlace", place: PlaceMatch): void;
  (e: "showCardPlace", id: string): void;
  (
    e: "setCardColor",
    columnID: string,
    cardId: string | undefined,
    color: string
  ): void;
  (
    e: "setCardDescription",
    columnID: string,
    cardId: string | undefined,
    description: string
  ): void;
  (
    e: "setCardDueDate",
    columnID: string,
    cardId: string | undefined,
    dueDate: Date | null,
    isCounterRelative: boolean,
    isCompleted: boolean
  ): void;
  (
    e: "setCardTags",
    columnID: string,
    cardId: string | undefined,
    tags: Array<Tag>
  ): void;
  (
    e: "setCardTasks",
    columnID: string,
    cardId: string | undefined,
    tasks: Array<Task>,
    checkedItem: boolean
  ): void;
  (e: "setChecklists", columnId: string, cardId: string | undefined, checklists: NonNullable<Card["checklists"]>): void;
  (e: "convertTask", columnId: string, cardId: string | undefined, taskId: string): void;
  (e: "editSyncedComment", columnId: string, cardId: string | undefined, id: string, text?: string): void;
  (e: "assignTeam", columnId: string, cardId: string | undefined, values: string[]): void;
  (e: "assignCard", columnId: string, cardId: string | undefined, values: CardAssignee[]): void;
  (e: "commentCard", columnId: string, cardId: string | undefined, text: string, instruction?: string): void;
  (e: "moveCard", boardId: string, listId: string): void;
  (
    e: "setCardTitle",
    columnID: string,
    cardId: string | undefined,
    title: string
  ): void;
  (
    e: "setCardPlanning",
    columnID: string,
    cardId: string | undefined,
    planning: Pick<Card, "priority" | "startDate">
  ): void;
  (e: "addGlobalTag", tag: Tag): void;
  (e: "openTagEdit"): void;
  (e: "archiveCard", columnId: string, cardId?: string): void;
  (e: "saveTemplate", card: Card): void;
  (
    e: "setCardDetails",
    columnId: string,
    cardId: string | undefined,
    patch: Partial<
      Pick<Card, "timeBlock" | "timeEntries" | "timerStartedAt" | "attachments" | "fieldValues" | "repeat" | "reminderMinutes" | "trelloCoverRequest" | "trelloDelete">
    >,
    action: string,
    detail?: string
  ): void;
}>();

const columnID = ref("");
const currentColumn = computed(() => props.boards.find((board) => board.id === props.boardId)
  ?.columns.find((column) => column.id === columnID.value));
const { textarea: titleTextArea, input: title } = useTextareaAutosize();
const description = ref("");
const tasks = ref<Task[]>([]);
watch(() => props.card?.tasks, (savedTasks) => {
  tasks.value = (savedTasks ?? []).map((task) => ({ ...task }));
});
const hideCheckedTasks = ref(false);
const selectedChecklist = ref("default");
const newChecklistName = ref("");
const checklistOptions = computed(() => [
  { value: "default", label: "Checklist" },
  ...(props.card?.checklists ?? []).map(({ id, name }) => ({ value: id, label: name })),
]);
const selectedTasks = computed(() => tasks.value
  .map((task, index) => ({ task, index }))
  .filter(({ task }) => (task.checklistId ?? "default") === selectedChecklist.value)
);
watch(() => props.card?.id, () => {
  selectedChecklist.value = "default";
  newChecklistName.value = "";
});
function addChecklist() {
  const name = newChecklistName.value;
  if (!name || !props.card) return;
  const id = generateUniqueID();
  emit("setChecklists", columnID.value, props.card.id, [...(props.card.checklists ?? []), { id, name }]);
  selectedChecklist.value = id;
  newChecklistName.value = "";
}

function removeChecklist() {
  if (!props.card || selectedChecklist.value === "default") return;
  const id = selectedChecklist.value;
  tasks.value = tasks.value.map((task) => task.checklistId === id ? { ...task, checklistId: undefined } : task);
  updateCardTasks();
  emit("setChecklists", columnID.value, props.card.id, (props.card.checklists ?? []).filter((item) => item.id !== id));
  selectedChecklist.value = "default";
}
const visibleTasks = computed(() =>
  selectedTasks.value.filter(({ task }) => !hideCheckedTasks.value || !task.finished)
);
const selectedColor = ref("");

const dueDate: Ref<Date | null> = ref(null);
const startDate = ref("");
const priority = ref<CardPriority | "">("");
const priorities: Array<CardPriority | ""> = [
  "",
  "low",
  "normal",
  "high",
  "urgent",
];
const isDueDateCounterRelative = ref(false);
const settingsStore = useSettingsStore();
const isDueDateCompleted = ref(false);

const tag = ref("");
const tags: Ref<Array<Tag>> = ref([]);
const autocompleteItems: Ref<Array<Tag>> = ref([]);

const isCustomColor = computed(() => selectedColor.value.startsWith("#"));
const customColor = ref("#ffffff");
const showCustomColorPopup = ref(false);

const titleEditing = ref(false);

const newTaskName = ref("");
const taskAddMode = ref(false);
const newTaskInput: Ref<HTMLTextAreaElement | null> = ref(null);

const currentlyEditingTaskIndex = ref(-1);
const currentlyEditingTaskName = ref("");
const taskEditMode = ref(false);

const draggingEnabled = ref(true);

function closeEditor() {
  updateDescription();
  emit("closeModal", columnID.value);
  titleEditing.value = false;
  taskAddMode.value = false;
  showCustomColorPopup.value = false;
  emitter.emit("columnDraggingOn");
}

function showPlaceOnMap(id: string) {
  closeEditor();
  emit("showCardPlace", id);
}

const enableTitleEditing = () => {
  emitter.emit("modalPreventClickOutsideClose");
  titleEditing.value = true;
};

const enableTaskAddMode = () => {
  taskAddMode.value = true;
};

const filteredItems = computed(() => {
  const currentInput = tag.value.trim().toLowerCase();
  return autocompleteItems.value.filter((item) =>
    item.text.toLowerCase().includes(currentInput)
  );
});

const getCheckedTaskNumber = computed(() => {
  return tasks.value.filter((task) => task.finished).length || 0;
});

const getTaskPercentage = computed(() => {
  if (!tasks.value || tasks.value.length === 0) return 0;

  return Math.floor((getCheckedTaskNumber.value / tasks.value.length) * 100);
});

watch(() => props.card?.tags, (items) => {
  tags.value = (items ?? []).map((tag) => ({ ...tag, style: tagStyle(tag) }));
}, { deep: true });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const beforeTagAdd = ({ tag, addTag }: any) => {
  // get all matches from autocomplete items (starts with), if it is only one, select it
  const matches = autocompleteItems.value.filter((item) =>
    item.text.toLowerCase().startsWith(tag.text.toLowerCase())
  );

  // check if autocomplete items have a tag with the same name
  const existingTag = autocompleteItems.value.find(
    (item) => item.text === tag.text
  );

  if (!existingTag) {
    if (matches.length === 1 && matches[0]) {
      tag.text = matches[0].text;
      tag.id = matches[0].id;
      tag.color = matches[0].color;
      tag.style = matches[0].style;
    } else {
      tag.id = generateUniqueID();
    }
  } else {
    tag.text = existingTag.text;
    tag.id = existingTag.id;
    tag.color = existingTag.color;
    tag.style = existingTag.style;
  }

  addTag();

  emit("addGlobalTag", tag);
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const updateTags = (newTags: any) => {
  tags.value = newTags;

  emit("setCardTags", columnID.value, props.card?.id, tags.value);
};

const closeModalAndOpenTagEdit = () => {
  emit("closeModal", columnID.value);
  titleEditing.value = false;
  taskAddMode.value = false;
  showCustomColorPopup.value = false;

  nextTick(() => {
    emit("openTagEdit");
  });
};

const createTask = () => {
  if (newTaskName.value == null || !/\S/.test(newTaskName.value)) return;

  const names = newTaskName.value
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean);
  for (const name of names) {
    tasks.value.push({ finished: false, id: generateUniqueID(), name, checklistId: selectedChecklist.value === "default" ? undefined : selectedChecklist.value });
  }
  newTaskName.value = "";
  taskAddMode.value = false;

  updateCardTasks();
};

const deleteTask = (index: number) => {
  tasks.value.splice(index, 1);
  updateCardTasks();
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const onTaskDrop = (dropResult: any) => {
  if (hideCheckedTasks.value) return;
  const slots = selectedTasks.value;
  const rearranged = applyDrag(slots.map(({ task }) => task), dropResult);
  const updated = [...tasks.value];
  slots.forEach(({ index }, at) => { updated[index] = rearranged[at]; });
  tasks.value = updated;
  updateCardTasks();
};

const enableTaskEditMode = (
  index: number,
  task: { finished: boolean; name: string }
) => {
  taskEditMode.value = true;
  draggingEnabled.value = false;
  currentlyEditingTaskIndex.value = index;
  currentlyEditingTaskName.value = task.name;
};

const updateTask = (index: number) => {
  const taskNameEmpty =
    currentlyEditingTaskName.value == null ||
    !/\S/.test(currentlyEditingTaskName.value);
  if (taskNameEmpty || currentlyEditingTaskIndex.value === -1) return;

  if (tasks.value[index]) {
    tasks.value[index].name = currentlyEditingTaskName.value;
  }

  currentlyEditingTaskIndex.value = -1;
  currentlyEditingTaskName.value = "";
  taskEditMode.value = false;
  draggingEnabled.value = true;

  updateCardTasks();
};

const updateCardTasks = (checkedItem = false) => {
  emit(
    "setCardTasks",
    columnID.value,
    props.card?.id,
    tasks.value.map((task) => ({ ...task })),
    checkedItem
  );
};

function setTaskMember(task: Task, event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  task.trelloMemberId = value;
  updateCardTasks();
}

const setTaskDeadline = (task: Task, event: Event) => {
  task.dueDate = (event.target as HTMLInputElement).value;
  updateCardTasks();
};

const resetDueDate = () => {
  dueDate.value = null;
  updateDueDate();
};

const toggleCardCompletion = () => {
  isDueDateCompleted.value = !isDueDateCompleted.value;
  updateDueDate();
};

const updateCardPlanning = () => {
  emit("setCardPlanning", columnID.value, props.card?.id, {
    startDate: startDate.value || undefined,
    priority: priority.value || undefined,
  });
};

const updateDueDate = () => {
  const card = props.card;
  if (!card) return;
  const storedDate = card.dueDate ? new Date(card.dueDate).getTime() : null;
  const date = dueDate.value?.getTime() ?? null;
  const storedRelative = card.isDueDateCounterRelative ?? settingsStore.defaultRelativeDueDatesEnabled;
  if (
    date === (storedDate !== null && Number.isFinite(storedDate) ? storedDate : null) &&
    isDueDateCounterRelative.value === storedRelative &&
    isDueDateCompleted.value === Boolean(card.isDueDateCompleted)
  ) return;
  emit(
    "setCardDueDate",
    columnID.value,
    props.card?.id,
    dueDate.value,
    isDueDateCounterRelative.value,
    isDueDateCompleted.value
  );
};

const updateDescription = () => {
  if (props.card && description.value !== (props.card.description || "")) {
    emit("setCardDescription", columnID.value, props.card.id, description.value);
  }
  emitter.emit("modalEnableClickOutsideClose");
};

function attachDescriptionFile(attachment: CardAttachment) {
  if (!props.card) return;
  emit(
    "setCardDetails",
    columnID.value,
    props.card.id,
    { attachments: [...(props.card.attachments || []), attachment] },
    "addedAttachment",
    attachment.name
  );
}

const updateTitle = () => {
  emitter.emit("modalEnableClickOutsideClose");

  if (title.value == null || !/\S/.test(title.value)) return;

  titleEditing.value = false;
  emit("setCardTitle", columnID.value, props.card?.id, title.value);
};

const setCardColor = (
  columnID: string,
  cardId: string | undefined,
  color: string
) => {
  selectedColor.value = color;
  emit("setCardColor", columnID, props.card?.id, color);
};

const dateToLocalFormat = (date: Date) =>
  date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function updateCustomColor(color: string) {
  if (color === customColor.value) return;
  customColor.value = color;
  setCardColor(columnID.value, props.card?.id, color);
}

watch(
  () => props.card?.id,
  () => {
    hideCheckedTasks.value = false;
  }
);

watch([() => props.card, () => props.columnId, () => props.globalTags], () => {
  const newVal = props;
  if (newVal) {
    if (!newVal.card) return;

    newTaskName.value = "";

    columnID.value = newVal.columnId;

    title.value = newVal.card.name;
    description.value = newVal.card.description || "";

    const savedDueDate = newVal.card.dueDate;
    const parsedDueDate =
      typeof savedDueDate === "string" ? new Date(savedDueDate) : savedDueDate;
    dueDate.value =
      parsedDueDate && !Number.isNaN(parsedDueDate.getTime())
        ? parsedDueDate
        : null;
    isDueDateCounterRelative.value =
      newVal.card.isDueDateCounterRelative !== undefined
        ? newVal.card.isDueDateCounterRelative
        : settingsStore.defaultRelativeDueDatesEnabled;
    isDueDateCompleted.value = newVal.card.isDueDateCompleted || false;
    startDate.value = newVal.card.startDate ?? "";
    priority.value = newVal.card.priority ?? "";

    tags.value = (newVal.card.tags ?? []).map((tag) => ({ ...tag, style: tagStyle(tag) }));
    tag.value = "";
    autocompleteItems.value = newVal.globalTags;

    /**
     * Enforce adding IDs to all card tasks
     * TODO: Potentially remove later on in a version with breaking change to make ID non-optional
     */
    const savedTasks = newVal.card.tasks || [];
    if (savedTasks.length > 0) {
      savedTasks.forEach((task) => {
        if (!task.id) {
          console.log("this should not happen again");
          task.id = generateUniqueID();
        }
      });
    }
    tasks.value = savedTasks.map((task) => ({ ...task }));

    selectedColor.value = newVal.card.color || "bg-elevation-2";
    if (newVal.card.color?.startsWith("#")) {
      customColor.value = newVal.card.color;
    }
  }
});
</script>

<style>
.v-popper__popper {
  z-index: 9999999999 !important;
}

.vue-tags-input {
  background-color: var(--elevation-1) !important;
  max-width: none !important;
}

.vue-tags-input .ti-new-tag-input {
  background: transparent;
  color: var(--text-dim-1);
}

.vue-tags-input .ti-input {
  padding: 8px 4px !important;
  background: var(--elevation-1);

  border: 1px solid var(--elevation-3) !important;
  border-radius: 8px;
}

.vue-tags-input ::-webkit-input-placeholder {
  color: var(--text-dim-3);
}

.vue-tags-input ::-moz-placeholder {
  color: var(--text-dim-3);
}

.vue-tags-input :-ms-input-placeholder {
  color: var(--text-dim-3);
}

.vue-tags-input :-moz-placeholder {
  color: var(--text-dim-3);
}

.vue-tags-input .ti-autocomplete {
  background: var(--elevation-2);
  border: 1px solid var(--elevation-3);
  border-top: none;
  border-radius: 0 0 8px 8px;

  z-index: 9999999999 !important;
  overflow: visible;

  position: unset !important;
}

.vue-tags-input .ti-tag {
  position: relative;
  background: var(--elevation-3);
}

.vc-light {
  /* Base */
  --vc-color: var(--text);
  --vc-bg: var(--bg-primary);
  --vc-border: var(--elevation-1);
  --vc-hover-bg: var(--elevation-2);
  --vc-focus-ring: 0 0 0 2px var(--accent);
  /* Calendar header */
  --vc-header-arrow-color: var(--text-dim-2);
  --vc-header-arrow-hover-bg: var(--elevation-2);
  --vc-header-title-color: var(--accent);
  /* Calendar weekdays */
  --vc-weekday-color: var(--text-dim-3);
  /* Calendar weeknumbers */
  --vc-weeknumber-color: var(--vc-gray-400);
  /* Calendar nav */
  --vc-nav-hover-bg: var(--vc-gray-200);
  --vc-nav-title-color: var(--vc-gray-900);
  --vc-nav-item-hover-box-shadow: none;
  --vc-nav-item-active-color: var(--vc-white);
  --vc-nav-item-active-bg: var(--vc-accent-500);
  --vc-nav-item-active-box-shadow: var(--vc-shadow);
  --vc-nav-item-current-color: var(--vc-accent-600);
  /* Calendar day popover */
  --vc-day-popover-container-color: var(--vc-white);
  --vc-day-popover-container-bg: var(--vc-gray-800);
  --vc-day-popover-container-border: var(--vc-gray-700);
  --vc-day-popover-header-color: var(--vc-gray-700);
  /* Popover content */
  --vc-popover-content-color: var(--vc-gray-900);
  --vc-popover-content-bg: var(--vc-gray-50);
  --vc-popover-content-border: var(--elevation-2);
  /* Time picker */
  --vc-time-picker-border: var(--elevation-1);
  --vc-time-weekday-color: var(--text-dim-3);
  --vc-time-month-color: var(--accent);
  --vc-time-day-color: var(--accent);
  --vc-time-year-color: var(--text-dim-3);
  /* Time select group */
  --vc-time-select-group-bg: var(--elevation-1);
  --vc-time-select-group-border: var(--elevation-2);
  --vc-time-select-group-icon-color: var(--accent);
  /* Base select */
  --vc-select-color: var(--text);
  --vc-select-bg: var(--elevation-1);
  --vc-select-hover-bg: var(--elevation-2);
  /* Calendar day */
  --vc-day-content-hover-bg: var(--elevation-2);
  --vc-day-content-disabled-color: var(--vc-gray-400);
  /* Calendar attributes */
  &.vc-attr,
  & .vc-attr {
    --vc-content-color: var(--vc-accent-600);
    --vc-highlight-outline-bg: var(--vc-white);
    --vc-highlight-outline-border: var(--accent);
    --vc-highlight-outline-content-color: var(--vc-accent-700);
    --vc-highlight-light-bg: var(--vc-accent-200);
    --vc-highlight-light-content-color: var(--vc-accent-900);
    --vc-highlight-solid-bg: var(--accent);
    --vc-highlight-solid-content-color: var(--vc-white);
    --vc-dot-bg: var(--accent);
    --vc-bar-bg: var(--accent);
  }
}

.vc-day.is-today .vc-day-content {
  border: 1.5px solid var(--accent);
  border-radius: 100%;
}
</style>

<style scoped>
textarea {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

textarea::-webkit-scrollbar {
  display: none;
}

input[type="color"] {
  -webkit-appearance: none;
  appearance: none;
  border-radius: 8px;
  cursor: pointer;
}
input[type="color"]::-webkit-color-swatch-wrapper {
  padding: 0;
  border-radius: 8px;
}
input[type="color"]::-webkit-color-swatch {
  border-radius: 8px;
  border-width: 2px;
  border-style: solid;
  border-color: var(--text);
}
</style>
