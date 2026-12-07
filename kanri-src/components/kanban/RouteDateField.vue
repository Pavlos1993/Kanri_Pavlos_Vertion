<template>
  <div class="route-date-field" @keydown.capture="cancelWithEscape">
    <span class="route-date-label">{{ label }}</span>
    <button ref="trigger" type="button" class="route-date-control route-date-trigger" :aria-label="label"
      :aria-expanded="open" :disabled="disabled" @click="toggle">
      <PhCalendarBlank class="size-4 shrink-0" aria-hidden="true" />
      {{ displayValue || (withTime ? "Choose date and time" : "Choose date") }}
    </button>
    <div v-if="open" class="route-date-panel" role="group" :aria-label="`Choose ${label.toLowerCase()}`">
      <div v-if="withTime" class="route-clock" role="group" aria-label="Time (24-hour)">
        <label class="route-date-time">Hour
          <ThemedPicker v-model="hour" :options="hourOptions" label="Hour" />
        </label>
        <label class="route-date-time">Minute
          <ThemedPicker v-model="minute" :options="minuteOptions" label="Minute" />
        </label>
      </div>
      <VDatePicker v-if="!actionsFirst" v-model="day" mode="date" borderless expanded transition="none" @dayclick="keepSelectedDay" />
      <p v-if="error" class="route-date-error" role="alert">{{ error }}</p>
      <div class="route-date-actions">
        <button type="button" class="route-date-control route-date-primary" @click="apply">Apply</button>
        <button type="button" class="route-date-control" @click="close">Cancel</button>
        <button v-if="modelValue && !required" type="button" class="route-date-control" @click="clear">Clear</button>
      </div>
      <VDatePicker v-if="actionsFirst" v-model="day" mode="date" borderless expanded transition="none" @dayclick="keepSelectedDay" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { PhCalendarBlank } from "@phosphor-icons/vue";
import { localDateKey } from "@/utils/cardFeatures";
import { parseLocalDateTime, toLocalDateTime } from "@/utils/routeTiming";

const props = defineProps<{
  label: string;
  modelValue?: string;
  fallback?: string;
  seed?: string;
  withTime?: boolean;
  open: boolean;
  disabled?: boolean;
  required?: boolean;
  actionsFirst?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [value: string | undefined]; "update:open": [open: boolean] }>();
const trigger = ref<HTMLButtonElement>();
const day = ref<Date>();
const hour = ref("09");
const minute = ref("00");
const clockOptions = (count: number) => Array.from({ length: count }, (_, number) => {
  const value = String(number).padStart(2, "0");
  return { value, label: value };
});
const hourOptions = clockOptions(24);
const minuteOptions = clockOptions(60);
const error = ref("");

const displayDate = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const displayClock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const visibleValue = computed(() => props.modelValue || props.fallback);
const displayValue = computed(() => {
  const value = visibleValue.value;
  if (!value) return "";
  const date = props.withTime ? new Date(value) : new Date(`${value}T12:00:00`);
  if (!Number.isFinite(date.getTime())) return "";
  return props.withTime ? `${displayDate.format(date)}, ${displayClock.format(date)}` : displayDate.format(date);
});

watch(() => props.open, (open) => {
  if (!open) return;
  const value = visibleValue.value || props.seed;
  const local = props.withTime ? toLocalDateTime(value) : value;
  const date = local ? new Date(`${local.slice(0, 10)}T12:00:00`) : new Date();
  day.value = Number.isFinite(date.getTime()) ? date : new Date();
  hour.value = local?.slice(11, 13) || "09";
  minute.value = local?.slice(14, 16) || "00";
  error.value = "";
}, { immediate: true });

watch([hour, minute, day], () => { error.value = ""; });

function keepSelectedDay(event: { date: Date }) { day.value = event.date; }

function cancelWithEscape(event: KeyboardEvent) {
  if (event.key !== "Escape" || !props.open) return;
  event.preventDefault();
  event.stopPropagation();
  close();
}

function toggle() {
  if (props.open) close();
  else emit("update:open", true);
}

function close() {
  if (!props.open) return;
  emit("update:open", false);
  trigger.value?.focus({ preventScroll: true });
}

function clear() {
  emit("update:modelValue", undefined);
  close();
}

function apply() {
  if (!day.value || !Number.isFinite(day.value.getTime())) {
    error.value = "Choose a date.";
    return;
  }
  const date = localDateKey(day.value);
  if (!props.withTime) {
    emit("update:modelValue", date);
    close();
    return;
  }
  const iso = parseLocalDateTime(`${date}T${hour.value}:${minute.value}`);
  if (!iso) {
    error.value = "That time does not exist on this date in your time zone.";
    return;
  }
  emit("update:modelValue", iso);
  close();
}
</script>

<style scoped>
/* Hallmark v2.0.0 | shape: app screen | theme: Kanri | signature: inline route calendar */
/* Critique: Keep the calendar and Apply in the route panel, with no second popup. */
.route-date-field { display: grid; min-width: 0; gap: .35rem; }
.route-date-label { font-weight: 500; }
.route-date-trigger { display: flex; align-items: center; gap: .45rem; text-align: left; }
.route-date-panel { display: grid; gap: .55rem; min-width: 0; padding: .5rem; border: 1px solid var(--desktop-edge); border-radius: .5rem; background: var(--elevation-2); }
.route-date-control { min-height: 2.25rem; border: 1px solid var(--text-dim-3); border-radius: .4rem; padding: .25rem .55rem; background: var(--elevation-1); color: var(--text); }
.route-clock { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.route-date-time { display: grid; gap: .25rem; min-width: 0; font-variant-numeric: tabular-nums; }
.route-clock :deep(.kanri-picker-trigger) { min-width: 0; width: 100%; }
.route-date-actions { display: flex; flex-wrap: wrap; gap: .35rem; }
.route-date-primary { background: var(--accent); color: var(--text-buttons); border-color: var(--accent); }
button.route-date-control:hover:not(:disabled) { box-shadow: inset 0 0 0 1px var(--text-dim-2); }
button.route-date-control:active:not(:disabled) { box-shadow: inset 0 0 0 2px var(--text-dim-2); }
.route-date-control:disabled { opacity: .55; cursor: not-allowed; }
.route-date-field :focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.route-date-error { color: var(--text); font-weight: 600; }
.route-date-panel :deep(.vc-container) {
  --vc-bg: var(--elevation-2);
  --vc-color: var(--text);
  --vc-header-title-color: var(--text);
  --vc-header-arrow-color: var(--text);
  --vc-header-arrow-hover-bg: var(--elevation-3);
  --vc-weekday-color: var(--text-dim-1);
  --vc-hover-bg: var(--elevation-3);
  --vc-focus-ring: 0 0 0 2px var(--accent);
  --vc-highlight-solid-bg: var(--accent);
  --vc-highlight-solid-content-color: var(--text-buttons);
  width: 100%; min-width: 0;
}
</style>
