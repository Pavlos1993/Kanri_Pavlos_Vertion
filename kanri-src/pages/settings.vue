<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>, gitoak -->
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
  <main id="settings" class="kanri-page overflow-auto">
    <ModalConfirmation
      v-show="deleteBoardModalVisible"
      :close-button-text="$t('general.cancelAction')"
      :confirm-button-text="
        $t('pages.settings.deleteAllDataConfirmationAction')
      "
      :description="$t('pages.settings.deleteAllDataConfirmationDescription')"
      :title="$t('pages.settings.deleteAllDataConfirmationHeading')"
      @closeModal="deleteBoardModalVisible = false"
      @confirmAction="deleteAllData"
    />

    <h1 class="text-4xl font-bold">
      {{ $t("pages.settings.settingsHeading") }}
    </h1>
    <span class="text-dim-3">{{
      $t("pages.settings.settingsHeadingSubtext")
    }}</span>

    <section id="theme-settings">
      <h2 class="mb-2 mt-6 text-2xl font-bold">
        {{ $t("pages.settings.sectionThemeHeading") }}
      </h2>
      <div id="theme-selection" v-if="!autoThemeEnabled" class="theme-library" role="group" :aria-label="$t('pages.settings.sectionThemeHeading')">
        <button
          v-for="option in themeOptions"
          :key="option.id"
          type="button"
          class="theme-option"
          :aria-pressed="activeTheme === option.id"
          @click="setTheme(option.id)"
        >
          <span v-if="option.id !== 'custom'" class="theme-board-preview" :style="previewColors(option.id)" aria-hidden="true">
            <span class="theme-preview-rail" />
            <span v-for="column in 3" :key="column" class="theme-preview-column">
              <span class="theme-preview-card" />
              <span v-if="column !== 3" class="theme-preview-card" />
            </span>
          </span>
          <span v-else class="theme-custom-preview" aria-hidden="true">
            <SwatchIcon class="size-7" />
          </span>
          <span class="theme-option-label">
            <component v-if="option.id !== 'custom'" :is="option.icon" class="size-5 shrink-0" aria-hidden="true" />
            <span>{{ option.label }}</span>
            <CheckIcon v-if="activeTheme === option.id" class="theme-selected size-4 shrink-0" aria-hidden="true" />
          </span>
        </button>
      </div>

      <button v-if="!autoThemeEnabled" type="button" class="theme-reload text-dim-2" @click="$router.go(0)">
        {{ $t("pages.settings.reloadTheme") }}
      </button>

      <div class="mt-3">
        <div class="mt-4 flex w-full max-w-[48rem] items-start justify-between gap-4">
          <span
            class="text-lg"
          >
            {{ $t("pages.settings.setThemeAuto") }}
          </span>
          <SwitchRoot
            v-model:checked="autoThemeEnabled"
            :aria-label="$t('pages.settings.setThemeAuto')"
            class="bg-elevation-2 bg-accent-checked relative flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full shadow-sm focus-within:outline focus-within:outline-black"
            @update:checked="setTheme('auto')"
          >
            <SwitchThumb
              class="bg-button-text my-auto block size-[18px] translate-x-0.5 rounded-full shadow-sm transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[19px]"
            />
          </SwitchRoot>
        </div>
      </div>

      <div v-if="themeEditorDisplayed" class="mt-6 text-lg">
        <h3 class="mb-2 font-semibold">
          {{ $t("pages.settings.customThemeEditorHeading") }}
        </h3>
        <CustomThemeEditor />
        <h3 class="font-semibold">
          {{ $t("pages.settings.customThemeImportHeading") }}
        </h3>
        <span class="text-dim-2 text-base">{{
          $t("pages.settings.customThemeImportHeadingSubtext")
        }}</span>
        <div class="my-2 flex flex-row gap-2">
          <button
            class="bg-elevation-1 bg-elevation-2-hover border-accent flex cursor-pointer flex-row items-center gap-2 rounded-md border border-dotted px-4 py-1"
            @click="importThemeFromJson"
          >
            <ArrowDownTrayIcon class="size-4" />
            {{ $t("general.importAction") }}
          </button>
          <button
            class="bg-elevation-1 bg-elevation-2-hover border-accent flex cursor-pointer flex-row items-center gap-2 rounded-md border border-dotted px-4 py-1"
            @click="exportThemeToJson"
          >
            <ArrowUpTrayIcon class="size-4" />
            {{ $t("general.exportAction") }}
          </button>
        </div>
      </div>
    </section>

    <section id="kanban-settings">
      <h2 class="mt-8 text-2xl font-bold">
        {{ $t("pages.settings.preferencesHeading") }}
      </h2>
      <span class="text-dim-3 mb-2">{{
        $t("pages.settings.preferencesSubtext")
      }}</span>

      <div class="mt-4 flex w-full max-w-[48rem] items-start justify-between gap-3">
        <div>
          <h3 class="text-lg">
            {{ $t("pages.settings.preferencesZoomHeading") }}
          </h3>
          <span class="text-dim-2">
            {{ $t("pages.settings.preferencesZoomSubtext") }}
          </span>
        </div>
        <KanbanZoomAdjustment v-model="columnZoomLevel" />
      </div>

      <div class="mt-4 flex w-full max-w-[48rem] items-start justify-between gap-3">
        <div>
          <h3 class="text-lg">
            {{ $t("pages.settings.preferencesAddToTopButtonHeading") }}
          </h3>
          <span class="text-dim-2">
            {{ $t("pages.settings.preferencesAddToTopButtonSubtext") }}
          </span>
        </div>
        <SwitchRoot
          v-model:checked="addToTopCheckbox"
          class="bg-elevation-2 bg-accent-checked relative flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full shadow-sm focus-within:outline focus-within:outline-black"
          @update:checked="toggleAddToTopButton"
        >
          <SwitchThumb
            class="bg-button-text my-auto block size-[18px] translate-x-0.5 rounded-full shadow-sm transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[19px]"
          />
        </SwitchRoot>
      </div>

      <div class="mt-4 flex w-full max-w-[48rem] items-start justify-between gap-3">
        <div>
          <h3 class="text-lg">
            {{ $t("pages.settings.preferencesDisplayNumberOfCardsHeading") }}
          </h3>
          <span class="text-dim-2">
            {{ $t("pages.settings.preferencesDisplayNumberOfCardsSubtext") }}
          </span>
        </div>
        <SwitchRoot
          v-model:checked="displayCardCountCheckbox"
          class="bg-elevation-2 bg-accent-checked relative flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full shadow-sm focus-within:outline focus-within:outline-black"
          @update:checked="toggleDisplayCardCount"
        >
          <SwitchThumb
            class="bg-button-text my-auto block size-[18px] translate-x-0.5 rounded-full shadow-sm transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[19px]"
          />
        </SwitchRoot>
      </div>

      <div class="mt-4 flex w-full max-w-[48rem] items-start justify-between gap-3">
        <div>
          <h3 class="text-lg">
            {{ $t("pages.settings.preferencesDefaultRelativeDueDatesHeading") }}
          </h3>
          <span class="text-dim-2">
            {{ $t("pages.settings.preferencesDefaultRelativeDueDatesSubtext") }}
          </span>
        </div>
        <SwitchRoot
          v-model:checked="globalSettingsStore.defaultRelativeDueDatesEnabled"
          class="bg-elevation-2 bg-accent-checked relative flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full shadow-sm focus-within:outline focus-within:outline-black"
          @update:checked="toggleDefaultRelativeDueDates"
        >
          <SwitchThumb
            class="bg-button-text my-auto block size-[18px] translate-x-0.5 rounded-full shadow-sm transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[19px]"
          />
        </SwitchRoot>
      </div>
    </section>

    <ConnectionSettings />

    <section id="miscellaneous-settings">
      <h2 class="mb-2 mt-8 text-2xl font-bold">
        {{ $t("pages.settings.miscellaneousHeading") }}
      </h2>

      <div class="flex flex-col gap-4">
        <div class="flex w-full max-w-[48rem] items-start justify-between gap-3">
          <div>
            <h3 class="text-lg">
              {{ $t("pages.settings.languageSelectorHeading") }}
              <span class="text-dim-3 text-sm">{{
                locale != "en" ? "(Language)" : ""
              }}</span>
            </h3>
            <span class="text-dim-2">
              {{ $t("pages.settings.languageSelectorSubtext") }}
            </span>
          </div>
          <LanguageSelector />
        </div>

        <div class="flex w-full max-w-[48rem] items-start justify-between gap-3">
          <div>
            <h3 class="text-lg">
              {{ $t("pages.settings.miscellaneousAnimationsHeading") }}
            </h3>
            <span class="text-dim-2">
              {{ $t("pages.settings.miscellaneousAnimationsSubtext") }}
            </span>
          </div>
          <SwitchRoot
            v-model:checked="globalSettingsStore.animationsEnabled"
            class="bg-elevation-2 bg-accent-checked relative flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full shadow-sm focus-within:outline focus-within:outline-black"
            @update:checked="toggleAnimations"
          >
            <SwitchThumb
              class="bg-button-text my-auto block size-[18px] translate-x-0.5 rounded-full shadow-sm transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[19px]"
            />
          </SwitchRoot>
        </div>

        <div class="flex w-full max-w-[48rem] items-start justify-between gap-3">
          <div>
            <h3 class="text-lg">
              {{ $t("pages.settings.miscellaneousAutostartHeading") }}
            </h3>
            <span class="text-dim-2">
              {{ $t("pages.settings.miscellaneousAutostartSubtext") }}
            </span>
          </div>
          <SwitchRoot
            v-model:checked="autostartCheckbox"
            class="bg-elevation-2 bg-accent-checked relative flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full shadow-sm focus-within:outline focus-within:outline-black"
            @update:checked="toggleAutostart"
          >
            <SwitchThumb
              class="bg-button-text my-auto block size-[18px] translate-x-0.5 rounded-full shadow-sm transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[19px]"
            />
          </SwitchRoot>
        </div>

        <div class="flex w-full max-w-3xl flex-wrap items-start justify-between gap-2 pr-4">
          <div>
            <h3 class="text-lg">Board recovery</h3>
            <p class="text-dim-2">Preview local board snapshots or restore a copy.</p>
          </div>
          <NuxtLink to="/recovery" class="bg-elevation-2 bg-elevation-2-hover rounded-md px-3 py-2 font-medium">
            Open board recovery
          </NuxtLink>
        </div>

        <div class="flex w-full max-w-[48rem] items-start justify-between gap-3">
          <div class="mb-8 flex w-full max-w-[48rem] items-start justify-between gap-3">
            <div>
              <h3 class="text-lg">
                {{ $t("pages.settings.miscellaneousDeleteAllDataHeading") }}
              </h3>
              <span class="text-dim-2"
                ><span class="text-normal font-semibold">{{
                  $t("pages.settings.miscellaneousDeleteAllDataSubtextRed")
                }}</span>
                {{
                  $t("pages.settings.miscellaneousDeleteAllDataSubtext")
                }}</span
              >
            </div>
            <button
              class="text-buttons bg-accent transition-button rounded-md px-4 py-2"
              @click="deleteBoardModalVisible = true"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { ThemeIdentifiers } from "@/types/kanban-types";
import type { Ref } from "vue";

import { useTauriStore } from "@/stores/tauriStore";
import { kanriThemeSchema } from "@/types/json-schemas";
import emitter from "@/utils/emitter";
import themes from "@/utils/themes";
import IconCatppuccin from "@/components/icon/Catppuccin.vue";
import { PhFlowerLotus, PhMountains, PhSunHorizon, PhWaves } from "@phosphor-icons/vue";
import {
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  CheckIcon,
  MoonIcon,
  SunIcon,
  SwatchIcon,
} from "@heroicons/vue/24/outline";

import { message, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";

import { useI18n } from "vue-i18n";

const router = useRouter();

const store = useTauriStore().store;
const globalSettingsStore = useSettingsStore();

const { t, locale } = useI18n();

const activeTheme: Ref<null | string> = ref("");
const themeEditorDisplayed = ref(false);
const autoThemeEnabled = ref(false);
const systemTheme = useDark();

const themeOptions = computed(() => [
  { id: "light", label: t("pages.settings.lightThemeOption"), icon: SunIcon },
  { id: "dark", label: t("pages.settings.darkThemeOption"), icon: MoonIcon },
  { id: "catppuccin", label: t("pages.settings.catppuccinThemeOption"), icon: IconCatppuccin },
  { id: "harborGlass", label: "Harbor Glass", icon: PhWaves },
  { id: "amberDusk", label: "Amber Dusk", icon: PhSunHorizon },
  { id: "mossAndStone", label: "Moss & Stone", icon: PhMountains },
  { id: "rosePaper", label: "Rose Paper", icon: PhFlowerLotus },
  { id: "custom", label: t("pages.settings.customThemeOption"), icon: SwatchIcon },
] as const);

function previewColors(id: keyof typeof themes) {
  const { bgPrimary, elevation2, elevation3, accent } = themes[id];
  return {
    "--preview-canvas": bgPrimary,
    "--preview-lane": elevation2,
    "--preview-card": elevation3,
    "--preview-accent": accent,
  };
}

const columnZoomLevel = ref(0);

const autostartCheckbox = ref(false);
const addToTopCheckbox = ref(false);
const displayCardCountCheckbox = ref(false);

const deleteBoardModalVisible = ref(false);

onMounted(async () => {
  emitter.emit("showSidebarBackArrow");

  addToTopCheckbox.value =
    (await store.get("addToTopOfColumnButtonEnabled")) || false;
  displayCardCountCheckbox.value =
    (await store.get("displayColumnCardCountEnabled")) || false;

  activeTheme.value = await store.get("activeTheme") || "dark";
  if (activeTheme.value === "auto") {
    autoThemeEnabled.value = true;
    activeTheme.value = systemTheme.value ? "dark" : "light";
  } else {
    autoThemeEnabled.value = false;
  }
  if (activeTheme.value === "custom") themeEditorDisplayed.value = true;

  const columnZoom: null | number = await store.get("columnZoomLevel");

  if (columnZoom == null) {
    await store.set("columnZoomLevel", 0);
    columnZoomLevel.value = 0;
  } else {
    columnZoomLevel.value = columnZoom;
  }

  const autostartStatus = await isEnabled();
  switch (autostartStatus) {
    case true:
      autostartCheckbox.value = true;
      break;

    case false:
      break;

    default:
      console.error("Error when fetching autostart status:", autostartStatus);
      break;
  }
});

const setTheme = async (themeName: ThemeIdentifiers) => {
  activeTheme.value = themeName;
  themeEditorDisplayed.value = false;

  if (themeName === "custom") {
    themeEditorDisplayed.value = true;
    return;
  }

  const resolvedTheme = themeName === "auto" ? (systemTheme.value ? "dark" : "light") : themeName;
  activeTheme.value = resolvedTheme;
  await store.set("activeTheme", themeName === "auto" && autoThemeEnabled.value ? "auto" : resolvedTheme);
  await store.set("colors", themes[resolvedTheme]);
  emitter.emit("updateColors");
};

const deleteAllData = async () => {
  if (!deleteBoardModalVisible.value) return;

  await store.reset();

  activeTheme.value = "dark";
  themeEditorDisplayed.value = false;

  globalSettingsStore.animationsEnabled = true;
  store.set("animationsEnabled", true); // Reset animations to true

  router.go(0);

  await message("Successfully deleted data.", { title: "Kanri", kind: "info" });
};

const toggleAutostart = async (autostartToggled: boolean) => {
  if (autostartToggled) {
    await enable();
  } else {
    await disable();
  }
};

const toggleAddToTopButton = async (addToTopToggled: boolean) => {
  if (addToTopToggled) {
    await store.set("addToTopOfColumnButtonEnabled", true);
  } else {
    await store.set("addToTopOfColumnButtonEnabled", false);
  }
};

const toggleAnimations = async (animationsToggled: boolean) => {
  if (animationsToggled) {
    emitter.emit("setAnimationsOn");
    await store.set("animationsEnabled", true);
  } else {
    emitter.emit("setAnimationsOff");
    await store.set("animationsEnabled", false);
  }
};

const toggleDisplayCardCount = async (displayCardCountToggled: boolean) => {
  if (displayCardCountToggled) {
    await store.set("displayColumnCardCountEnabled", true);
  } else {
    await store.set("displayColumnCardCountEnabled", false);
  }
};

const toggleDefaultRelativeDueDates = async (relativeToggled: boolean) => {
  if (relativeToggled) {
    await store.set("defaultRelativeDueDatesEnabled", true);
  } else {
    await store.set("defaultRelativeDueDatesEnabled", false);
  }
};

const exportThemeToJson = async () => {
  const filePath = await save({
    defaultPath: "./kanri_theme_export.json",
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    title: t("pages.settings.exportThemeDialogTitle"),
  });

  const colors = await store.get("colors");

  const fileContents = JSON.stringify(colors, null, 2);

  if (filePath == null) return;
  await writeTextFile(filePath, fileContents);
};

const importThemeFromJson = async () => {
  const selected = await open({
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    multiple: false,
  });

  if (selected === null) return;

  const textFile = await readTextFile(selected as string);
  if (!textFile) return;

  let parsedJson = null;
  try {
    parsedJson = JSON.parse(textFile);
  } catch (error) {
    console.error("Could not parse imported JSON;", error);
    await message(t("pages.settings.loadJsonErrorMessage"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (parsedJson === null) return;

  let zodParsed = null;
  try {
    zodParsed = kanriThemeSchema.parse(parsedJson);
  } catch (error) {
    console.error(error);
    await message(t("pages.settings.parseJsonErrorMessage"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (zodParsed === null) return;

  await store.set("colors", zodParsed);
  await store.set("activeTheme", "custom");
  await store.set("savedCustomTheme", zodParsed);
  emitter.emit("updateColors");

  // Manual refresh
  router.go(0);
};
</script>

<style>
.bg-accent-checked[data-state="checked"] {
  background-color: var(--accent);
}

.bg-text {
  background-color: var(--text);
}
</style>


<style scoped>
/* Hallmark · app component: Brewlane theme library · v2.0.0 */
/* Critique: Show the actual board palette and give each choice an identifiable icon. */
/* waive 39b: Theme options include a board preview, which doubles as a generous click target. */
.theme-library {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 10rem), 1fr));
  gap: 0.75rem;
  max-width: 48rem;
  margin-inline-end: 1rem;
}

.theme-option {
  display: flex;
  min-width: 0;
  flex-direction: column;
  justify-content: flex-end;
  gap: 0.375rem;
  padding: 0.375rem;
  border: 1px solid var(--desktop-edge);
  border-radius: 0.625rem;
  background: var(--elevation-1);
  text-align: start;
}

.theme-option:hover {
  background: var(--elevation-2);
}

.theme-option[aria-pressed="true"] {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}

.theme-option:focus-visible,
.theme-reload:focus-visible {
  outline: 2px solid var(--text);
  outline-offset: 2px;
}

.theme-board-preview {
  display: grid;
  grid-template-columns: 0.5rem repeat(3, minmax(0, 1fr));
  gap: 0.25rem;
  width: 100%;
  min-height: 3.75rem;
  padding: 0.375rem;
  border: 1px solid var(--desktop-edge);
  border-radius: 0.375rem;
  background: var(--preview-canvas);
}

.theme-custom-preview {
  display: grid;
  min-height: 3.75rem;
  place-items: center;
  border-radius: 0.375rem;
  background: var(--desktop-inset);
  color: var(--text-dim-1);
}

.theme-reload {
  min-height: 2rem;
  margin-top: 0.375rem;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.theme-preview-rail,
.theme-preview-column {
  border-radius: 0.2rem;
  background: var(--preview-lane);
}

.theme-preview-rail {
  border-top: 0.375rem solid var(--preview-accent);
}

.theme-preview-column {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.25rem 0.2rem;
}

.theme-preview-card {
  height: 0.55rem;
  border-radius: 0.125rem;
  background: var(--preview-card);
}

.theme-preview-column:nth-child(2) .theme-preview-card:first-child {
  border-inline-start: 2px solid var(--preview-accent);
}

.theme-option-label {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2rem;
  padding-inline: 0.25rem;
  font-size: 0.875rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.theme-selected {
  margin-inline-start: auto;
  color: var(--accent);
}
</style>
