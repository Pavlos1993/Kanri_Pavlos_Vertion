<template>
  <section class="git-history bg-elevation-1 text-normal" aria-labelledby="git-history-heading">
    <header class="git-header">
      <div>
        <h2 id="git-history-heading" class="text-xl font-semibold">Git history</h2>
        <p v-if="settings?.repository" class="git-path text-dim-1">{{ settings.repository }}</p>
      </div>
      <div class="git-actions">
        <button v-if="settings?.repository" type="button" class="git-button" :disabled="loading" @click="load">
          Refresh
        </button>
        <button v-if="settings?.repository" type="button" class="git-button" :aria-expanded="editing" @click="editing = !editing">
          Repository settings
        </button>
      </div>
    </header>

    <GitHistoryOptions v-if="editing || !settings?.repository" :model-value="settings" @update:model-value="$emit('update:settings', $event)" />
    <p v-if="!settings?.repository" class="git-state text-dim-1">Link a local Git repository to see its branches, tags, and commits.</p>
    <p v-else-if="error" class="git-state" role="alert">{{ error }}</p>
    <p v-else-if="loading && !rows.length" class="git-state" role="status">Loading commits…</p>
    <p v-else-if="!rows.length" class="git-state text-dim-1">This repository has no commits yet.</p>

    <div v-if="rows.length" class="git-workspace">
      <div class="git-list" :aria-busy="loading">
        <ul aria-label="Commit graph">
          <li v-for="(row, index) in rows" :key="row.commit?.id ?? index" class="git-row">
            <code class="git-graph" aria-hidden="true">{{ row.graph }}</code>
            <button v-if="row.commit" type="button" class="git-commit" :aria-current="row.commit.id === selected?.id ? 'true' : undefined" @click="selectCommit(row.commit)">
              <span class="git-subject">{{ row.commit.subject || '(No commit message)' }}</span>
              <span v-if="row.commit.refs" class="git-refs text-dim-1">{{ row.commit.refs }}</span>
              <code class="git-hash text-dim-1">{{ row.commit.id.slice(0, 8) }}</code>
            </button>
          </li>
        </ul>
        <div v-if="commitCount >= limit" class="git-state">
          <button v-if="limit < maxCommits" type="button" class="git-button" :disabled="loading" @click="loadOlder">Load older commits</button>
          <p v-else class="text-dim-1">Showing up to {{ maxCommits }} recent commits.</p>
        </div>
      </div>
      <aside ref="detailPanel" class="git-detail" tabindex="-1" aria-label="Commit details">
        <template v-if="selected">
          <h3 class="font-semibold">{{ selected.subject || '(No commit message)' }}</h3>
          <p class="git-author text-dim-1"><span>{{ selected.author }}</span><time :datetime="selected.date">{{ selected.date }}</time></p>
          <p v-if="selected.refs" class="text-dim-1">{{ selected.refs }}</p>
          <code class="git-path text-dim-1">{{ selected.id }}</code>
          <p v-if="detailsLoading" role="status">Loading commit details…</p>
          <p v-else-if="detailsError" role="alert">{{ detailsError }}</p>
          <template v-else-if="details">
            <p v-if="details.message.trim() !== selected.subject" class="git-message">{{ details.message }}</p>
            <h4 class="font-semibold">Changed files</h4>
            <ul v-if="details.files.length" class="git-files">
              <li v-for="file in details.files" :key="file"><code>{{ file }}</code></li>
            </ul>
            <p v-else class="text-dim-1">No files changed.</p>
          </template>
        </template>
        <p v-else class="text-dim-1">Select a commit to see its details.</p>
      </aside>
    </div>
  </section>
</template>

<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
import type { GitHistorySettings } from "@/types/kanban-types";

type Commit = { id: string; subject: string; author: string; date: string; refs: string };
type Row = { graph: string; commit: Commit | null };
type Details = { message: string; files: string[] };

const props = defineProps<{ settings?: GitHistorySettings }>();
defineEmits<{ "update:settings": [settings: GitHistorySettings | undefined] }>();

const pageSize = 100;
const maxCommits = 2000;
const limit = ref(pageSize);
const rows = shallowRef<Row[]>([]);
const selected = shallowRef<Commit>();
const detailPanel = ref<HTMLElement>();
const details = shallowRef<Details>();
const commitCount = computed(() => rows.value.filter((row) => row.commit).length);
const loading = ref(false);
const detailsLoading = ref(false);
const error = ref("");
const detailsError = ref("");
const editing = ref(false);
let historyRequest = 0;

async function load() {
  const request = ++historyRequest;
  const repository = props.settings?.repository;
  error.value = "";
  loading.value = Boolean(repository);
  if (!repository) return;
  try {
    const result = await invoke<Row[]>("read_git_history", { repository, limit: limit.value });
    if (request !== historyRequest) return;
    rows.value = result;
    selected.value = result.find((row) => row.commit?.id === selected.value?.id && row.commit)?.commit ?? undefined;
  } catch (reason) {
    if (request === historyRequest) error.value = typeof reason === "string" ? reason : "Could not read Git history.";
  } finally {
    if (request === historyRequest) loading.value = false;
  }
}

function selectCommit(commit: Commit) {
  selected.value = commit;
  if (window.matchMedia("(max-width: 52rem)").matches) {
    void nextTick(() => detailPanel.value?.focus());
  }
}

function loadOlder() {
  limit.value = Math.min(maxCommits, limit.value + pageSize);
  void load();
}

watch(() => props.settings?.repository, () => {
  rows.value = [];
  selected.value = undefined;
  limit.value = pageSize;
  void load();
}, { immediate: true });

watch([() => props.settings?.repository, selected], async ([repository, commit], _, onCleanup) => {
  let active = true;
  onCleanup(() => { active = false; });
  details.value = undefined;
  detailsError.value = "";
  detailsLoading.value = Boolean(repository && commit);
  if (!repository || !commit) return;
  try {
    const result = await invoke<Details>("read_git_commit", { repository, id: commit.id });
    if (active) details.value = result;
  } catch (reason) {
    if (active) detailsError.value = typeof reason === "string" ? reason : "Could not read this commit.";
  } finally {
    if (active) detailsLoading.value = false;
  }
});
</script>

<style scoped>
/* Hallmark v2.0.0 | shape: app screen | theme: Kanri | signature: commit graph */
/* Critique: Keep branch continuity aligned with row height and keep details beside history. */
.git-history { max-width: 90rem; margin-inline: auto; border: 1px solid var(--desktop-edge); border-radius: 0.75rem; padding: 1rem; }
.git-header, .git-actions { display: flex; flex-wrap: wrap; align-items: start; gap: 0.5rem; }
.git-header { justify-content: space-between; }
.git-path, .git-detail { overflow-wrap: anywhere; min-width: 0; }
.git-path { font-size: 0.8125rem; }
.git-button { min-height: 2rem; padding: 0.3rem 0.65rem; border-radius: 0.4rem; background: var(--elevation-2); font-size: 0.875rem; }
.git-button:hover:not(:disabled) { background: var(--elevation-3); }
.git-history button:active:not(:disabled) { background: var(--elevation-3); }
.git-button:disabled { background: var(--elevation-1); color: var(--text-dim-3); cursor: not-allowed; }
.git-history :is(button, aside):focus-visible { outline: 2px solid var(--text); outline-offset: -2px; }
.git-state { padding: 0.75rem 0; font-size: 0.875rem; }
.git-workspace { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); margin-top: 0.75rem; border-top: 1px solid var(--desktop-edge); }
.git-list, .git-detail { max-height: 65vh; overflow: auto; }
.git-detail { display: grid; align-content: start; gap: 0.5rem; border-inline-start: 1px solid var(--desktop-edge); padding: 0.75rem; font-size: 0.875rem; }
.git-row { display: flex; align-items: center; min-height: 1.625rem; line-height: 1.625rem; }
.git-graph { flex: 0 0 auto; white-space: pre; color: var(--text-dim-1); }
.git-commit { display: flex; align-items: center; flex: 1; min-width: 0; gap: 0.5rem; padding-inline: 0.35rem; text-align: start; white-space: nowrap; border-radius: 0.25rem; font-size: 0.875rem; }
.git-commit:hover, .git-commit[aria-current] { background: var(--elevation-2); }
.git-commit[aria-current] { box-shadow: inset 2px 0 var(--accent); }
.git-subject, .git-refs { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.git-subject { flex: 1; }
.git-refs { max-width: 33%; font-size: 0.75rem; }
.git-hash { flex-shrink: 0; font-size: 0.75rem; }
.git-author { display: flex; flex-wrap: wrap; column-gap: 0.6rem; }
.git-message { white-space: pre-wrap; }
.git-files li { border-top: 1px solid var(--desktop-edge); padding-block: 0.25rem; }
@media (max-width: 52rem) {
  .git-workspace { grid-template-columns: minmax(0, 1fr); }
  .git-detail { border-inline-start: 0; border-top: 1px solid var(--desktop-edge); }
  .git-list { max-height: 45vh; }
}
@media (max-width: 42rem) {
  .git-refs { display: none; }
}
</style>
