<template>
  <div class="git-options">
    <label class="git-check">
      <input type="checkbox" :checked="!!modelValue" :disabled="picking" @change="toggle" />
      <span>Add a Git history view</span>
    </label>
    <p v-if="suggested && !modelValue" class="text-dim-1">The agent suggests Git history for this project.</p>
    <template v-if="modelValue">
      <div class="git-actions">
        <button type="button" class="git-control bg-elevation-2 bg-elevation-3-hover" :disabled="picking" @click="choose">
          {{ modelValue.repository ? "Change repository" : "Choose repository" }}
        </button>
        <span class="git-path text-dim-1">{{ modelValue.repository || "You can link a repository later." }}</span>
      </div>
      <label class="git-check">
        <input type="checkbox" :checked="modelValue.openByDefault" @change="changeDefault" />
        <span>Open in Git history</span>
      </label>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
import type { GitHistorySettings } from "@/types/kanban-types";

defineProps<{ suggested?: boolean }>();
const modelValue = defineModel<GitHistorySettings>();
const picking = ref(false);
const error = ref("");

function toggle(event: Event) {
  error.value = "";
  modelValue.value = (event.target as HTMLInputElement).checked
    ? { repository: null, openByDefault: true } : undefined;
}

function changeDefault(event: Event) {
  if (modelValue.value) {
    modelValue.value = { ...modelValue.value, openByDefault: (event.target as HTMLInputElement).checked };
  }
}

async function choose() {
  picking.value = true;
  error.value = "";
  try {
    const repository = await invoke<string | null>("pick_git_repository");
    if (repository && modelValue.value) modelValue.value = { ...modelValue.value, repository };
  } catch (reason) {
    error.value = typeof reason === "string" ? reason : "Could not choose a Git repository.";
  } finally {
    picking.value = false;
  }
}
</script>

<style scoped>
/* Hallmark v2.0.0 | shape: app screen | theme: Kanri | signature: commit graph */
/* Critique: Keep repository setup inline and show the selected path. */
.git-options { display: grid; gap: 0.55rem; padding-block: 0.75rem; font-size: 0.875rem; }
.git-options .git-check, .git-actions { display: flex; align-items: center; gap: 0.55rem; }
.git-actions { flex-wrap: wrap; }
.git-options .git-check input { width: auto; accent-color: var(--accent); }
.git-control { min-height: 2rem; padding: 0.3rem 0.65rem; border-radius: 0.4rem; white-space: nowrap; }
.git-path { overflow-wrap: anywhere; min-width: 0; }
.git-options :is(button, input):focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.git-options button:active:not(:disabled) { background: var(--elevation-3); }
.git-options button:disabled { background: var(--elevation-1); color: var(--text-dim-3); cursor: not-allowed; }
</style>
