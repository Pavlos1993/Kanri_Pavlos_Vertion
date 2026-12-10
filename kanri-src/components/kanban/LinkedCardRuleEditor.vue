<template>
  <section class="linked-rules border-t border-elevation-3 pt-3" aria-labelledby="linked-rules-heading">
    <h3 id="linked-rules-heading">Create linked cards</h3>
    <p class="rule-help">When a parent card enters the trigger list, create one linked card from a template.</p>
    <ul v-if="board.linkedCardRules?.length" class="rule-list">
      <li v-for="rule in board.linkedCardRules" :key="rule.id">
        <div class="rule-summary">
          <strong>{{ rule.name || templateName(rule.templateId) }}</strong>
          <span>{{ listName(rule.sourceListId) }} → {{ listName(rule.destinationListId) }}</span>
        </div>
        <div class="rule-actions">
          <button type="button" class="rule-button" @click="edit(rule)">Edit</button>
          <button type="button" class="rule-button" @click="remove(rule.id)">Remove rule</button>
        </div>
      </li>
    </ul>

    <form class="rule-form" @submit.prevent="save">
      <h4>{{ editingId ? "Edit linked-card rule" : "New linked-card rule" }}</h4>
      <div class="rule-grid">
        <label>Automation name
          <input v-model.trim="name" maxlength="160" placeholder="Uses the template name if blank" />
        </label>
        <div class="rule-field">
          <span>Generated card name</span>
          <ThemedPicker :model-value="titleMode" :options="linkedCardTitleModes" label="Generated card name" @update:model-value="setTitleMode" />
        </div>
        <div class="rule-field">
          <span>Trigger list</span>
          <ThemedPicker :model-value="sourceListId" :options="listOptions" label="Trigger list" placeholder="Choose list" @update:model-value="setSourceList" />
        </div>
        <div class="rule-field">
          <span>Destination list</span>
          <ThemedPicker v-model="destinationListId" :options="destinationOptions" label="Destination list" placeholder="Choose list" />
        </div>
      </div>
      <div class="rule-template-row">
        <div class="rule-field">
          <span>Card template</span>
          <ThemedPicker v-model="templateId" :options="templateOptions" label="Card template"
            :disabled="!templateOptions.length" :placeholder="templateOptions.length ? 'Choose template' : 'No templates yet'" />
        </div>
        <button type="button" class="rule-button" :aria-expanded="creatingTemplate" aria-controls="workflow-template-form" @click="toggleTemplate">
          {{ creatingTemplate ? "Close template editor" : "Create template" }}
        </button>
      </div>
      <div class="rule-preview">
        <span>Generated title preview</span>
        <output>{{ preview }}</output>
      </div>
      <div class="rule-actions">
        <button type="submit" class="rule-button rule-primary" :disabled="!canSave">{{ editingId ? "Save changes" : "Add rule" }}</button>
        <button v-if="editingId" type="button" class="rule-button" @click="reset">Cancel</button>
      </div>
    </form>

    <form v-if="creatingTemplate" id="workflow-template-form" class="rule-form" @submit.prevent="saveTemplate">
      <h4>New card template</h4>
      <label>Template name <input ref="templateNameInput" v-model.trim="newTemplateName" maxlength="160" required /></label>
      <label>Description <textarea v-model.trim="description" rows="2" maxlength="1500" /></label>
      <label>Checklist items, one per line <textarea v-model="checklist" rows="4" maxlength="6000" /></label>
      <div class="rule-actions">
        <button type="submit" class="rule-button rule-primary" :disabled="!newTemplateName || newTemplateName === '---'">Save and select template</button>
        <button type="button" class="rule-button" @click="toggleTemplate">Cancel</button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import type { Board, Card, Column, LinkedCardRule, LinkedCardTitleMode } from "@/types/kanban-types";
import { generateUniqueID } from "@/utils/idGenerator";
import { linkedCardTitle, linkedCardTitleModes, validLinkedCardRule } from "@/utils/linkedCardRules";

const props = defineProps<{ board: Board; columns: Column[] }>();
const emit = defineEmits<{ save: [rule: LinkedCardRule]; remove: [id: string]; createTemplate: [template: Card] }>();
const editingId = ref("");
const name = ref("");
const titleMode = ref<LinkedCardTitleMode>("parent-template");
const sourceListId = ref("");
const destinationListId = ref("");
const templateId = ref("");
const creatingTemplate = ref(false);
const templateNameInput = ref<HTMLInputElement>();
const newTemplateName = ref("");
const description = ref("");
const checklist = ref("");
const listName = (id: string) => props.columns.find((list) => list.id === id)?.title ?? "Unavailable list";
const findTemplate = (id: string) => props.board.cardTemplates?.find((template) => template.id === id);
const templateName = (id: string) => findTemplate(id)?.name ?? "Unavailable template";
const preview = computed(() => linkedCardTitle({ name: name.value, titleMode: titleMode.value },
  "Villa Aster", findTemplate(templateId.value)?.name ?? "Template name"));
const draft = computed<LinkedCardRule>(() => ({
  id: editingId.value,
  name: name.value || undefined,
  titleMode: titleMode.value,
  sourceListId: sourceListId.value,
  destinationListId: destinationListId.value,
  templateId: templateId.value,
}));
const canSave = computed(() => validLinkedCardRule(props.board, draft.value));

const listOptions = computed(() => props.columns.map((list) => ({ value: list.id, label: list.title })));
const destinationOptions = computed(() => listOptions.value.filter((option) => option.value !== sourceListId.value));
const templateOptions = computed(() => (props.board.cardTemplates ?? []).flatMap(
  ({ id, name }) => id ? [{ value: id, label: name }] : [],
));

function setTitleMode(value: string) {
  const mode = linkedCardTitleModes.find((option) => option.value === value);
  if (mode) titleMode.value = mode.value;
}

function setSourceList(value: string) {
  sourceListId.value = value;
  if (value === destinationListId.value) destinationListId.value = "";
}

function edit(rule: LinkedCardRule) {
  editingId.value = rule.id;
  name.value = rule.name ?? "";
  titleMode.value = rule.titleMode ?? "parent-template";
  sourceListId.value = rule.sourceListId;
  destinationListId.value = rule.destinationListId;
  templateId.value = rule.templateId;
}

function reset() {
  editingId.value = "";
  name.value = "";
  titleMode.value = "parent-template";
  sourceListId.value = "";
  destinationListId.value = "";
  templateId.value = "";
}

function save() {
  if (!canSave.value) return;
  emit("save", { ...draft.value, id: editingId.value || generateUniqueID() });
  reset();
}

function remove(id: string) {
  emit("remove", id);
  if (editingId.value === id) reset();
}

async function toggleTemplate() {
  creatingTemplate.value = !creatingTemplate.value;
  if (creatingTemplate.value) {
    await nextTick();
    templateNameInput.value?.focus();
  }
}

function saveTemplate() {
  if (!newTemplateName.value || newTemplateName.value === "---") return;
  const id = generateUniqueID();
  const escaped = description.value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  emit("createTemplate", {
    id,
    name: newTemplateName.value,
    description: escaped ? `<p>${escaped.replace(/\r?\n/g, "<br>")}</p>` : "",
    tasks: checklist.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      .map((item) => ({ id: generateUniqueID(), name: item, finished: false })),
  });
  templateId.value = id;
  creatingTemplate.value = false;
  newTemplateName.value = "";
  description.value = "";
  checklist.value = "";
}
</script>

<style scoped>
/* Hallmark · component: linked-card rule editor · genre: modern-minimal · theme: Brewlane · v2.0.0 */
/* Critique: Keep the rule compact and show the actual generated title before save. */
.linked-rules { display: grid; gap: .5rem; min-width: 0; }
.linked-rules h3 { font-weight: 600; }
.linked-rules h4 { font-weight: 650; }
.rule-help, .rule-summary span, .rule-preview span { color: var(--text-dim-1); font-size: .875rem; }
.rule-list li, .rule-template-row, .rule-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.rule-list li { justify-content: space-between; padding-block: .625rem; border-top: 1px solid var(--desktop-edge); }
.rule-summary { display: grid; min-width: 0; overflow-wrap: anywhere; }
.rule-form, .rule-list { width: 100%; max-width: 44rem; }
.rule-form { display: grid; gap: .75rem; padding-block: .5rem; }
.rule-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: .75rem; }
.rule-form label, .rule-field { display: grid; min-width: 0; gap: .25rem; font-size: .875rem; }
.rule-template-row { align-items: end; }
.rule-template-row .rule-field { flex: 1 1 14rem; }
.rule-form :is(input, textarea) { width: 100%; min-width: 0; min-height: 2.25rem; padding: .25rem .625rem; border: 1px solid color-mix(in srgb, var(--text) 55%, var(--elevation-2)); border-radius: .375rem; background: var(--elevation-2); color: var(--text); }
.rule-button { min-height: 2.25rem; padding: .375rem .75rem; border-radius: .375rem; background: var(--elevation-2); color: var(--text); font-size: .875rem; }
.rule-primary { background: var(--accent); color: var(--text-buttons); font-weight: 600; }
.rule-button:hover:not(:disabled) { box-shadow: inset 0 0 0 1px currentColor; }
.rule-button:active:not(:disabled) { box-shadow: inset 0 0 0 2px currentColor; }
.rule-button:disabled { opacity: .6; cursor: not-allowed; }
.rule-form :is(button, input, textarea):focus-visible, .rule-list button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.rule-field :deep(.kanri-picker-trigger) { width: 100%; min-width: 0; }
.rule-preview { display: grid; overflow-wrap: anywhere; border-inline-start: 2px solid var(--accent); padding-inline-start: .625rem; }
.rule-preview output { font-weight: 600; }
</style>
