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
  <div class="overflow-auto">
    <div
      :style="cssVars"
      :data-brewlane-surface="brandSurface"
      :class="[
        globalSettingsStore.animationsEnabled ? '' : 'disable-animations',
      ]"
      class="default-layout custom-scrollbar-hidden overflow-auto"
    >
      <div v-if="mounted">
        <Sidebar class="fixed left-0 w-8" @open-commands="palette?.open()" />
        <CommandPalette ref="palette" />
      </div>
      <div class="min-h-screen pl-16">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup>
import CommandPalette from "@/components/CommandPalette.vue";
import { useTauriStore } from "@/stores/tauriStore";
import { getContrast, hslToHex, rgbToHsl } from "@/utils/colorUtils";
import emitter from "@/utils/emitter";
import themes, { dark } from "@/utils/themes";
import versionInfo from "@/version_info.json";

const store = useTauriStore().store;
const savedColors = ref(null);
const mounted = ref(false);
const palette = ref(null);

const { setLocale, setLocaleCookie } = useI18n();

const globalSettingsStore = useSettingsStore();

const systemTheme = useDark();
const autoThemeEnabled = ref(false);

onMounted(async () => {
  const currentVersionIdentifier = `${versionInfo.buildMajor}.${versionInfo.buildMinor}.${versionInfo.buildRevision}`;
  const lastInstalledVersionNumber = await store.get("lastInstalledVersion");
  if (
    lastInstalledVersionNumber === null ||
    lastInstalledVersionNumber !== currentVersionIdentifier
  ) {
    emitter.emit("openChangelogModal");
    await store.set("lastInstalledVersion", currentVersionIdentifier);
  }

  const localeSaved = await store.get("locale");
  if (localeSaved !== null) {
    setLocale(localeSaved);
    setLocaleCookie(localeSaved);
    console.log("loaded locale from store:", localeSaved);
  }

  const animationsEnabledSaved = await store.get("animationsEnabled");
  if (typeof animationsEnabledSaved === "boolean") {
    globalSettingsStore.animationsEnabled = animationsEnabledSaved;
  } else {
    await store.set("animationsEnabled", true);
    globalSettingsStore.animationsEnabled = true;
  }

  // Load defaultRelativeDueDatesEnabled preference
  const relativeDueDatesPref = await store.get(
    "defaultRelativeDueDatesEnabled"
  );
  if (relativeDueDatesPref !== null) {
    globalSettingsStore.defaultRelativeDueDatesEnabled = relativeDueDatesPref;
  } else {
    await store.set("defaultRelativeDueDatesEnabled", false);
    globalSettingsStore.defaultRelativeDueDatesEnabled = false;
  }

  const storedTheme = await store.get("activeTheme");
  const storedColors = await store.get("colors");
  autoThemeEnabled.value = storedTheme === "auto";
  const themeName = autoThemeEnabled.value ? (systemTheme.value ? "dark" : "light") : storedTheme || "dark";
  const builtIn = Object.hasOwn(themes, themeName) ? themes[themeName] : undefined;
  savedColors.value = builtIn ?? storedColors ?? dark;
  if (!storedTheme) await store.set("activeTheme", themeName);
  if (builtIn && Object.keys(builtIn).some((key) => storedColors?.[key] !== builtIn[key])) {
    await store.set("colors", builtIn);
  }

  mounted.value = true;

  emitter.on("updateColors", async () => {
    nextTick(async () => {
      savedColors.value = await store.get("colors");
    });
    savedColors.value = await store.get("colors");
  });
});

onUnmounted(() => {
  emitter.off("updateColors");
  emitter.off("setAnimationsOn");
  emitter.off("setAnimationsOff");
});

watch(systemTheme, async (newValue) => {
  autoThemeEnabled.value = (await store.get("activeTheme")) === "auto";
  const resolvedThemeName = newValue ? "dark" : "light";

  if (autoThemeEnabled.value) {
    autoThemeEnabled.value = true;
    savedColors.value = themes[resolvedThemeName];

    await store.set("activeTheme", "auto");
    await store.set("colors", themes[resolvedThemeName]);
  }
});

const increaseSaturation = (hex) => {
  if (hex == undefined) return;

  const rgb = hex
    .replace(
      /^#?([a-f\d])([a-f\d])([a-f\d])$/i,
      (m, r, g, b) => "#" + r + r + g + g + b + b
    )
    .substring(1)
    .match(/.{2}/g)
    .map((x) => parseInt(x, 16));

  const hslColor = rgbToHsl(...rgb);

  hslColor[0] = Math.round(hslColor[0]);
  hslColor[1] =
    Math.round(hslColor[1]) < 80
      ? Math.round(hslColor[1] + 20)
      : Math.round(hslColor[1]);
  hslColor[2] = Math.round(hslColor[2]);

  return hslToHex(...hslColor);
};

const activeColors = computed(() => savedColors.value ?? dark);
const brandSurface = computed(() => getContrast(activeColors.value.bgPrimary) === "text-gray-50" ? "dark" : "light");
const cssVars = computed(() => {
  const colors = activeColors.value;
  return {
    "--accent": colors.accent,
    "--accent-darker": colors.accentDarker,
    "--bg-primary": colors.bgPrimary,
    "--elevation-1": colors.elevation1,
    "--elevation-2": colors.elevation2,
    "--elevation-3": colors.elevation3,
    "--logo-accent": increaseSaturation(colors.accent),
    "--text": colors.text,
    "--text-buttons": colors.textButtons,
    "--text-dim-1": colors.textD1,
    "--text-dim-2": colors.textD2,
    "--text-dim-3": colors.textD3,
    "--text-dim-4": colors.textD4,
  };
});
</script>

<style>
.disable-animations * {
  -webkit-transition: none !important;
  -moz-transition: none !important;
  -o-transition: none !important;
  transition: none !important;
}

.default-layout {
  background-color: var(--bg-primary);
  color: var(--text);
  transition: color 0.5s cubic-bezier(0.17, 0.67, 0.83, 0.67);
  transition: background-color 0.5s cubic-bezier(0.17, 0.67, 0.83, 0.67);
  overscroll-behavior: none;
  -webkit-overflow-scrolling: touch;
}

.bg-primary {
  background-color: var(--bg-primary);
}

.bg-primary-darker {
  background-color: color-mix(in srgb, var(--bg-primary) 100%, black 10%);
}

.fill-bg-primary-darker {
  fill: color-mix(in srgb, var(--bg-primary) 100%, black 10%);
}

.bg-elevation-1 {
  background-color: var(--elevation-1);
}

.bg-elevation-2 {
  background-color: var(--elevation-2);
}

.bg-elevation-2-hover:hover {
  background-color: var(--elevation-2);
}

.bg-elevation-3 {
  background-color: var(--elevation-3);
}

.bg-elevation-3-hover:hover {
  background-color: var(--elevation-3);
}

.bg-elevation-4 {
  background-color: color-mix(in srgb, var(--elevation-3) 95%, white);
}

.bg-button-text {
  background-color: var(--text-buttons);
}

.bg-accent {
  background-color: var(--accent);
}

.bg-accent:hover {
  background-color: var(--accent-darker);
}

.bg-accent-no-hover {
  background-color: var(--accent);
}

.border-b-bg-primary {
  border-bottom-color: var(--bg-primary);
}

.border-elevation-1 {
  border-color: var(--elevation-1);
}

.border-elevation-2 {
  border-color: var(--elevation-2);
}

.border-elevation-3 {
  border-color: var(--elevation-3);
}

.border-elevation-5 {
  border-color: color-mix(in srgb, var(--elevation-3) 85%, white);
}

.border-accent {
  border-color: var(--accent);
}

.border-accent-focus:focus {
  border-color: var(--accent);
}

.text-accent-lighter {
  color: color-mix(in srgb, var(--accent) 70%, white);
}

.text-accent-logo-icon {
  color: var(--logo-accent);
}

.text-accent {
  color: var(--accent);
}

.text-accent-hover:hover {
  color: var(--accent);
}

.text-accent-darker-hover:hover {
  color: var(--accent-darker);
}

.text-normal {
  color: var(--text);
}

.text-dim-1 {
  color: var(--text-dim-1);
}

.text-dim-2 {
  color: var(--text-dim-2);
}

.text-dim-3 {
  color: var(--text-dim-3);
}

.text-dim-3-placeholder::placeholder {
  color: var(--text-dim-3);
}

.text-dim-4 {
  color: var(--text-dim-4);
}

.text-buttons {
  color: var(--text-buttons);
}

.text-no-overflow {
  overflow-wrap: break-word;
  white-space: normal;
  overflow: hidden;
}

.text-no-overflow-task {
  overflow-wrap: anywhere;
  white-space: normal;
  overflow: hidden;
}

.transition-button {
  transition-property:
    color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 300ms;
}

.page-enter-active,
.page-leave-active {
  transition-property: opacity, transform;
  transition-timing-function: cubic-bezier(0.55, 0, 0.1, 1);
  overflow: hidden;
}

.page-enter-active {
  transition-property: opacity, transform;
  transition-duration: 180ms;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
}

.page-enter-from {
  transform: translateY(0.35rem);
  overflow: hidden;
}
</style>
