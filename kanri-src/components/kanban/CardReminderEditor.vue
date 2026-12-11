<template>
  <section class="flex min-w-0 flex-col gap-2" aria-label="Follow-up reminder">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-medium">Follow-up reminder</h3>
      <button type="button" class="bg-elevation-2 bg-elevation-3-hover rounded-md px-2.5 py-1.5 text-sm"
        :disabled="!loaded || busy" :aria-expanded="editing" @click="toggleEditor">
        {{ editing ? "Cancel" : reminder ? "Edit" : "Set reminder" }}
      </button>
    </div>

    <div v-if="reminder && !editing" class="text-dim-1 flex flex-col gap-0.5 text-sm">
      <span v-if="reminder.note" class="text-normal break-words">{{ reminder.note }}</span>
      <time :datetime="reminder.at">{{ formattedDateTime.format(new Date(reminder.at)) }}</time>
      <span v-if="isDue" class="font-medium">Alert due</span>
      <span v-else-if="reminder.advanceMinutes">Alerts {{ formattedDateTime.format(reminderAlertTime(reminder)) }}</span>
    </div>

    <div v-if="editing" class="flex flex-col gap-3">
      <div class="follow-up-schedule">
        <div class="flex min-w-0 flex-col gap-1">
          <span class="text-dim-1 text-xs">Date</span>
          <VDatePicker v-model="day" mode="date" :popover="{ visibility: 'click', placement: 'bottom-start' }">
            <template #default="{ togglePopover }">
              <button type="button" class="follow-up-field flex items-center gap-2 text-left"
                :aria-label="`Follow-up date, ${dateLabel}`" :disabled="busy" @click="togglePopover()">
                <PhCalendarBlank class="size-4 shrink-0" aria-hidden="true" />
                <span class="truncate">{{ dateLabel }}</span>
              </button>
            </template>
          </VDatePicker>
        </div>
        <label class="flex min-w-0 flex-col gap-1">
          <span class="text-dim-1 text-xs">Time</span>
          <input v-model="time" type="time" class="follow-up-field" :disabled="busy" />
        </label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-dim-1 text-sm">Notify me</span>
        <div class="ml-auto">
          <ThemedPicker v-model="advance" :options="advanceOptions" label="Notify me" :disabled="busy" />
        </div>
      </div>
      <label class="flex min-w-0 flex-col gap-1">
        <span class="text-dim-1 text-xs">Comment <span class="text-dim-1">(optional)</span></span>
        <input v-model.trim="note" type="text" maxlength="240" placeholder="Send a follow-up"
          class="follow-up-field" :disabled="busy" @keydown.enter.prevent="submit(false)" />
      </label>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button v-if="reminder" type="button" class="bg-elevation-2 bg-elevation-3-hover rounded-md px-2 py-1.5 text-sm"
          :disabled="busy" @click="submit(true)">Remove</button>
        <button type="button" class="bg-accent text-buttons ml-auto rounded-md px-3 py-1.5 text-sm font-medium"
          :disabled="busy" @click="submit(false)">{{ busy ? "Saving…" : "Save reminder" }}</button>
      </div>
    </div>
    <p v-if="error || loadError" role="alert" class="text-sm">{{ error || loadError }}</p>
  </section>
</template>

<script setup lang="ts">
import { PhCalendarBlank } from "@phosphor-icons/vue";
import { parseLocalDateTime, toLocalDateTime } from "@/utils/routeTiming";
import { reminderAlertTime } from "@/composables/useCardReminders";
import { deadlineReminderOptions } from "@/utils/boardNotifications";
import { localDateKey } from "@/utils/cardFeatures";

const props = defineProps<{ boardId: string; cardId: string; title: string }>();
const { find, save, now, loaded, loadError } = useCardReminders();
const reminder = computed(() => find(props.boardId, props.cardId));
const isDue = computed(() => reminder.value && reminderAlertTime(reminder.value) <= now.value);
const editing = ref(false);
const busy = ref(false);
const error = ref("");
const day = ref<Date | null>(null);
const time = ref("");
const formattedDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const formattedDateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const dateLabel = computed(() => day.value ? formattedDate.format(day.value) : "Choose date");
const note = ref("");
const advance = ref("0");
const advanceOptions = [
  { value: "0", label: "At follow-up time" },
  ...deadlineReminderOptions.filter(({ value }) => value !== "off" && value !== "0"),
];

function toggleEditor() {
  if (busy.value) return;
  editing.value = !editing.value;
  error.value = "";
  if (!editing.value) return;
  const saved = reminder.value;
  const date = saved ? new Date(saved.at) : new Date(Date.now() + 60 * 60 * 1000);
  day.value = date;
  time.value = toLocalDateTime(date.toISOString()).slice(11, 16);
  note.value = saved?.note ?? "";
  advance.value = String(saved?.advanceMinutes ?? 0);
}

async function submit(remove: boolean) {
  if (busy.value) return;
  const { boardId, cardId, title } = props;
  const scheduledAt = day.value && time.value ? parseLocalDateTime(`${localDateKey(day.value)}T${time.value}`) : undefined;
  const timestamp = scheduledAt ? Date.parse(scheduledAt) : NaN;
  const existing = reminder.value;
  const advanceMinutes = Number(advance.value);
  const sameSchedule = existing && timestamp === Date.parse(existing.at)
    && advanceMinutes === (existing.advanceMinutes ?? 0);
  if (!remove && !scheduledAt) {
    error.value = "Choose a valid date and time.";
    return;
  }
  if (!remove && !sameSchedule && timestamp <= Date.now()) {
    error.value = "Choose a future follow-up date and time.";
    return;
  }
  if (!remove && !sameSchedule && timestamp - advanceMinutes * 60_000 <= Date.now()) {
    error.value = "Choose a shorter interval or a later follow-up time.";
    return;
  }

  busy.value = true;
  error.value = "";
  try {
    await save(boardId, cardId, remove ? undefined : {
      boardId, cardId, title, note: note.value, at: scheduledAt!, advanceMinutes, read: sameSchedule ? existing.read : false,
    });
    editing.value = false;
  } catch {
    error.value = "Could not save your reminder. Try again.";
  } finally {
    busy.value = false;
  }
}
</script>


<style scoped>
/* Hallmark · component: follow-up reminder · theme: Brewlane · v2.0.0 */
/* Keep the date and time adjacent and give each its own control. */
.follow-up-schedule {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
  gap: 0.5rem;
}
.follow-up-field {
  min-height: 2.25rem;
  width: 100%;
  min-width: 0;
  padding: 0.375rem 0.625rem;
  border: 1px solid var(--elevation-3);
  border-radius: 0.375rem;
  background: var(--elevation-2);
  color: var(--text);
  font-size: 0.875rem;
}
</style>
