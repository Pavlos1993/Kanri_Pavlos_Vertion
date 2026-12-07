<template>
  <section class="project-notebook" aria-labelledby="project-notes-heading">
    <aside class="notebook-index">
      <header class="notebook-index-header">
        <h2 id="project-notes-heading" class="text-lg font-semibold">Project notes</h2>
        <button type="button" class="notebook-button notebook-primary" :disabled="deleting" @click="create">
          <PhPlus aria-hidden="true" class="size-4" /> New note
        </button>
      </header>
      <label v-if="notes.length" class="notebook-search">
        <PhMagnifyingGlass class="size-4 shrink-0" aria-hidden="true" />
        <input v-model="query" type="search" aria-label="Search notes" placeholder="Search notes" />
      </label>
      <ul class="notebook-list" aria-label="Notes">
        <li v-for="note in matches" :key="note.id">
          <button type="button" class="notebook-note" :aria-pressed="note.id === draft?.id" :disabled="deleting" @click="choose(note)">
            <PhNoteBlank class="size-4 shrink-0 text-dim-1" aria-hidden="true" />
            <span class="min-w-0">
              <strong class="block truncate">{{ note.title.trim() || 'Untitled note' }}</strong>
              <span v-if="note.body.trim()" class="block truncate text-xs text-dim-1">{{ note.body.trim().replace(/\s+/g, ' ') }}</span>
            </span>
          </button>
        </li>
      </ul>
      <p v-if="query && !matches.length" class="px-2 py-3 text-sm text-dim-1">No matching notes.</p>
    </aside>

    <div v-if="draft" class="notebook-editor" :data-mode="mode">
      <header class="notebook-editor-tools">
        <div class="notebook-modes" role="group" aria-label="Note view">
          <button type="button" class="notebook-button" :aria-pressed="mode === 'write'" @click="mode = 'write'">Write</button>
          <button type="button" class="notebook-button" :aria-pressed="mode === 'preview'" @click="mode = 'preview'">Preview</button>
        </div>
        <div class="ml-auto flex flex-wrap items-center gap-2">
          <button v-if="status === 'failed'" type="button" class="notebook-button" @click="flush">Retry save</button>
          <span class="text-xs text-dim-1" role="status">{{ statusLabel }}</span>
          <button type="button" class="notebook-button" :aria-expanded="confirming" :disabled="deleting" aria-label="Delete note" title="Delete note" @click="confirming = !confirming">
            <PhTrash class="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>
      <div v-if="confirming" class="notebook-confirm">
        <p class="mr-auto text-sm">Delete this note?</p>
        <button type="button" class="notebook-button" :disabled="deleting" @click="confirming = false">Cancel</button>
        <button type="button" class="notebook-button notebook-danger" :disabled="deleting" @click="remove">Delete</button>
      </div>
      <div class="notebook-sheet">
        <template v-if="mode === 'write'">
          <input ref="titleInput" v-model="draft.title" :disabled="deleting" class="notebook-title" :maxlength="maxNoteTitle" aria-label="Note title" placeholder="Untitled note"
            @input="queueSave" @keydown.enter.prevent="bodyInput?.focus()" @keydown.ctrl.s.prevent="flush" @keydown.meta.s.prevent="flush" />
          <div class="notebook-format" role="group" aria-label="Markdown formatting">
            <button type="button" class="notebook-button" aria-label="Bold" title="Bold" @click="format('**', '**', 'Bold text')"><PhTextB class="size-4" aria-hidden="true" /></button>
            <button type="button" class="notebook-button" aria-label="Italic" title="Italic" @click="format('*', '*', 'Italic text')"><PhTextItalic class="size-4" aria-hidden="true" /></button>
            <button type="button" class="notebook-button" aria-label="Heading" title="Heading" @click="format('## ', '', 'Heading', true)"><PhTextH class="size-4" aria-hidden="true" /></button>
            <button type="button" class="notebook-button" aria-label="Bulleted list" title="Bulleted list" @click="format('- ', '', 'List item', true)"><PhListBullets class="size-4" aria-hidden="true" /></button>
            <button type="button" class="notebook-button" aria-label="Insert link" title="Insert link" @click="format('[', '](https://)', 'Link text')"><PhLinkSimple class="size-4" aria-hidden="true" /></button>
          </div>
          <textarea ref="bodyInput" v-model="draft.body" :disabled="deleting" class="notebook-body" aria-label="Note body" placeholder="Start writing…" :maxlength="maxNoteBody"
            @input="queueSave" @keydown.ctrl.s.prevent="flush" @keydown.meta.s.prevent="flush" />
        </template>
        <template v-else>
          <h3 class="notebook-title">{{ draft.title.trim() || 'Untitled note' }}</h3>
          <div v-if="draft.body.trim()" class="notebook-preview">
            <KanbanAgentMarkdown :text="draft.body" />
          </div>
          <p v-else class="mt-4 text-sm text-dim-1">This note is empty.</p>
        </template>
      </div>
    </div>

    <div v-else class="notebook-empty">
      <PhNoteBlank class="size-7 text-dim-1" aria-hidden="true" />
      <h3 class="text-lg font-semibold">Create your first note</h3>
      <p class="text-sm text-dim-1">Keep decisions, meeting notes, and reference links with this project.</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import {
  PhLinkSimple, PhListBullets, PhMagnifyingGlass, PhNoteBlank, PhPlus, PhTextB, PhTextH, PhTextItalic, PhTrash,
} from "@phosphor-icons/vue";
import { generateUniqueID } from "@/utils/idGenerator";
import { maxNoteBody, maxNoteTitle, type ProjectNote } from "@/utils/projectNotes";

const props = defineProps<{
  notes: ProjectNote[];
  saveNote: (note: ProjectNote) => Promise<boolean>;
  deleteNote: (id: string) => Promise<boolean>;
}>();
const query = ref("");
const draft = ref<ProjectNote>();
const mode = ref<"write" | "preview">("write");
const titleInput = ref<HTMLInputElement>();
const bodyInput = ref<HTMLTextAreaElement>();
const status = ref<"idle" | "saving" | "saved" | "failed">("idle");
const confirming = ref(false);
const deleting = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
let dirty = false;
let revision = 0;

const statusLabel = computed(() => ({
  idle: "", saving: "Saving…", saved: "Saved", failed: "Save failed",
})[status.value]);
const matches = computed(() => {
  const term = query.value.trim().toLocaleLowerCase();
  return term ? props.notes.filter((note) => `${note.title}\n${note.body}`.toLocaleLowerCase().includes(term)) : props.notes;
});

watch(() => props.notes, (notes) => {
  if (deleting.value || dirty) return;
  const selected = notes.find((note) => note.id === draft.value?.id);
  if (selected) {
    draft.value = { ...selected };
  } else if (status.value !== "saving") {
    open(notes[0]);
  }
}, { immediate: true });

function open(note?: ProjectNote) {
  revision++;
  draft.value = note ? { ...note } : undefined;
  status.value = "idle";
  confirming.value = false;
}

function choose(note: ProjectNote) {
  if (draft.value?.id === note.id) return;
  void flush();
  open(note);
}

async function create() {
  void flush();
  query.value = "";
  mode.value = "write";
  open({ id: generateUniqueID(), title: "", body: "" });
  dirty = true;
  void flush();
  await nextTick();
  titleInput.value?.focus();
}

function queueSave() {
  dirty = true;
  revision++;
  status.value = "saving";
  clearTimeout(timer);
  timer = setTimeout(flush, 550);
}

async function flush() {
  clearTimeout(timer);
  if (!draft.value || !dirty) return;
  dirty = false;
  const savedRevision = revision;
  const note = { ...draft.value, updatedAt: new Date().toISOString() };
  status.value = "saving";
  const saved = await props.saveNote(note);
  if (savedRevision !== revision || note.id !== draft.value?.id) return;
  status.value = saved ? "saved" : "failed";
  dirty = !saved;
}

async function remove() {
  if (!draft.value || deleting.value) return;
  clearTimeout(timer);
  dirty = false;
  const id = draft.value.id;
  const oldDraft = { ...draft.value };
  deleting.value = true;
  revision++;
  const saved = await props.deleteNote(id);
  deleting.value = false;
  if (!saved) {
    open(oldDraft);
    dirty = true;
    status.value = "failed";
    return;
  }
  open(props.notes[0]);
  await nextTick();
  if (draft.value) titleInput.value?.focus();
}

async function format(prefix: string, suffix: string, sample: string, newLine = false) {
  const input = bodyInput.value;
  if (!input || !draft.value || deleting.value) return;
  const { selectionStart: start, selectionEnd: end } = input;
  const text = draft.value.body;
  const leading = newLine && start > 0 && text[start - 1] !== "\n" ? "\n" : "";
  const selection = text.slice(start, end) || sample;
  const next = text.slice(0, start) + leading + prefix + selection + suffix + text.slice(end);
  if (next.length > maxNoteBody) return;
  draft.value.body = next;
  queueSave();
  await nextTick();
  input.focus();
  const from = start + leading.length + prefix.length;
  input.setSelectionRange(from, from + selection.length);
}

onBeforeUnmount(() => { void flush(); });
</script>

<style scoped>
/* Hallmark · app screen: project notebook · theme: Kanri · v2.0.0 */
/* A compact note index leaves the larger pane for writing and reading. */
.project-notebook { display: grid; grid-template-columns: minmax(13rem, 17rem) minmax(0, 1fr); flex: 1 1 auto; grid-template-rows: minmax(0, 1fr); min-width: 0; min-height: 0; border: 1px solid var(--elevation-3); border-radius: .875rem; background: var(--elevation-1); }
.notebook-index { display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: .875rem; border-inline-end: 1px solid var(--elevation-3); }
.notebook-index-header { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.notebook-button { display: inline-flex; align-items: center; justify-content: center; min-height: 2rem; gap: .375rem; padding: .375rem .625rem; border-radius: .4rem; font-size: .8125rem; font-weight: 600; }
.notebook-primary { color: var(--text-buttons); background: var(--accent); }
.notebook-primary:hover { background: var(--accent-darker); }
.notebook-search { flex: none; display: flex; align-items: center; gap: .375rem; padding: .375rem .5rem; margin-top: .75rem; background: var(--elevation-2); border: 1px solid var(--elevation-3); border-radius: .5rem; }
.notebook-search input { width: 100%; min-width: 0; background: transparent; font-size: .875rem; }
.notebook-list { margin-top: .5rem; min-height: 0; overflow-y: auto; padding: .125rem; }
.notebook-note { display: flex; width: 100%; align-items: flex-start; gap: .5rem; min-width: 0; padding: .55rem; border-radius: .45rem; text-align: left; font-size: .875rem; }
.notebook-note:is(:hover, [aria-pressed="true"]), .notebook-button:not(.notebook-primary):is(:hover, [aria-pressed="true"]) { background: var(--elevation-2); }
.notebook-note[aria-pressed="true"] { box-shadow: inset 2px 0 var(--accent); }
.notebook-editor { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.notebook-editor-tools { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; padding: .625rem .875rem; border-bottom: 1px solid var(--elevation-3); }
.notebook-modes, .notebook-format { display: flex; gap: .25rem; }
.notebook-sheet {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  padding: clamp(.875rem, 2vw, 1.75rem);
}
.notebook-sheet > :is(.notebook-title, .notebook-format) { flex-shrink: 0; }
.notebook-title { display: block; width: 100%; min-width: 0; padding: .25rem; border-radius: .375rem; background: transparent; font-size: 1.65rem; line-height: 1.25; font-weight: 650; overflow-wrap: anywhere; }
.notebook-format { flex-wrap: wrap; margin-block: .75rem .375rem; border-block: 1px solid var(--elevation-3); padding-block: .25rem; }
.notebook-body { display: block; width: 100%; flex: 1 1 auto; min-height: 8rem; padding: .5rem .25rem; resize: none; border-radius: .375rem; background: transparent; line-height: 1.65; }
.notebook-preview { max-width: 76ch; margin-top: .75rem; padding: .25rem; line-height: 1.65; }
.notebook-confirm { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: .375rem; padding: .5rem .875rem; border-bottom: 1px solid var(--elevation-3); }
.notebook-danger { color: color-mix(in srgb, var(--kanri-card-red) 60%, var(--text)); }
.notebook-empty { display: grid; place-content: center; justify-items: center; gap: .375rem; text-align: center; padding: 2rem 1rem; }
.project-notebook button:active { background: var(--elevation-3); }
.project-notebook button:disabled { background: var(--elevation-1); color: var(--text-dim-1); cursor: not-allowed; }
.project-notebook :is(button, input, textarea, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
@media (max-width: 700px), (max-height: 480px) {
  .project-notebook { flex: 1 0 auto; grid-template-rows: auto; }
  .notebook-sheet { overflow: visible; }
  .notebook-body { min-height: 13rem; resize: vertical; }
}
@media (max-width: 700px) {
  .project-notebook { grid-template-columns: minmax(0, 1fr); }
  .notebook-index { border-inline-end: 0; border-bottom: 1px solid var(--elevation-3); }
  .notebook-list { max-height: 10rem; }
}
</style>
