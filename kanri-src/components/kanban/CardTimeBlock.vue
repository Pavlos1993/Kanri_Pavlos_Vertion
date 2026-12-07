<template>
  <KanbanCardEditorPanel title="Calendar time block" @toggle="onPanelToggle">
    <form class="time-block" @submit.prevent="save">
      <div class="time-block-fields" :data-editing="editing">
        <KanbanRouteDateField label="Starts" :model-value="start" with-time required actions-first
          :open="editing === 'start'" @update:open="togglePicker('start', $event)" @update:model-value="setStart" />
        <KanbanRouteDateField label="Ends" :model-value="end" with-time required actions-first
          :open="editing === 'end'" @update:open="togglePicker('end', $event)" @update:model-value="setEnd" />
      </div>
      <p v-if="error" class="time-block-note" role="alert">{{ error }}</p>
      <div class="time-block-footer">
        <span v-if="durationLabel" class="time-block-note">
          <PhClock class="size-4" aria-hidden="true" /> {{ durationLabel }}
        </span>
        <div class="time-block-actions">
          <button v-if="modelValue" type="button" class="time-block-secondary" @click="emit('update:modelValue', undefined)">Remove</button>
          <button type="submit" class="time-block-primary" :disabled="!canSave">Save time block</button>
        </div>
      </div>
    </form>
  </KanbanCardEditorPanel>
</template>

<script setup lang="ts">
import { PhClock } from "@phosphor-icons/vue";
import KanbanRouteDateField from "@/components/kanban/RouteDateField.vue";
import { timeBlockDates, type CardTimeBlock } from "@/utils/cardTimeBlock";

const props = defineProps<{ modelValue?: CardTimeBlock }>();
const emit = defineEmits<{ "update:modelValue": [value: CardTimeBlock | undefined] }>();
type Field = "start" | "end";
const editing = ref<Field>();
const start = ref("");
const end = ref("");
const minuteMs = 60_000;
const minutes = computed(() => (Date.parse(end.value) - Date.parse(start.value)) / minuteMs);
const durationLabel = computed(() => {
  if (!Number.isInteger(minutes.value) || minutes.value < 1 || minutes.value > 1440) return "";
  const hours = Math.floor(minutes.value / 60);
  const remainder = minutes.value % 60;
  return [hours ? `${hours} hr` : "", remainder ? `${remainder} min` : ""].filter(Boolean).join(" ");
});
const error = computed(() => minutes.value <= 0 ? "Choose an end after the start." :
  minutes.value > 1440 ? "A time block can last up to 24 hours." : "");
const canSave = computed(() => Boolean(durationLabel.value) && !editing.value &&
  (start.value !== props.modelValue?.startsAt || minutes.value !== props.modelValue?.durationMinutes));

function reset() {
  const saved = timeBlockDates(props.modelValue);
  const initialStart = saved?.start ?? new Date();
  if (!saved) initialStart.setMinutes(Math.ceil((initialStart.getMinutes() + 1) / 15) * 15, 0, 0);
  start.value = initialStart.toISOString();
  end.value = (saved?.end ?? new Date(initialStart.getTime() + 30 * minuteMs)).toISOString();
  editing.value = undefined;
}
watch(() => props.modelValue, reset, { immediate: true });

function togglePicker(field: Field, open: boolean) {
  editing.value = open ? field : undefined;
}
function onPanelToggle(open: boolean) {
  if (!open) editing.value = undefined;
}
function setStart(value?: string) {
  if (!value) return;
  const length = durationLabel.value ? minutes.value : 30;
  start.value = value;
  end.value = new Date(Date.parse(value) + length * minuteMs).toISOString();
}
function setEnd(value?: string) {
  if (value) end.value = value;
}
function save() {
  if (canSave.value) emit("update:modelValue", { startsAt: start.value, durationMinutes: minutes.value });
}
</script>

<style scoped>
/* Hallmark · component: calendar time block · theme: Kanri · v2.0.0 */
/* The range shares Kanri’s inline calendar and keeps the duration in sight. */
.time-block { display: grid; gap: .75rem; padding: .25rem; }
.time-block-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); align-items: start; gap: .75rem; }
.time-block-fields[data-editing] { grid-template-columns: minmax(0, 1fr); }
.time-block-note { display: flex; align-items: center; gap: .375rem; color: var(--text-dim-1); font-size: .875rem; }
.time-block-footer, .time-block-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.time-block-footer { padding-top: .75rem; border-top: 1px solid var(--elevation-3); }
.time-block-actions { margin-inline-start: auto; }
.time-block button { min-height: 2.5rem; border-radius: .5rem; padding: .375rem .75rem; font-size: .875rem; font-weight: 600; }
.time-block-primary { background: var(--accent); color: var(--text-buttons); }
.time-block-primary:hover { background: var(--accent-darker); }
.time-block-secondary { background: var(--elevation-2); }
.time-block-secondary:hover { background: var(--elevation-3); }
.time-block button:active { box-shadow: inset 0 0 0 1px var(--text-dim-2); }
.time-block button:disabled { background: var(--elevation-2); color: var(--text-dim-1); cursor: not-allowed; }
.time-block button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
