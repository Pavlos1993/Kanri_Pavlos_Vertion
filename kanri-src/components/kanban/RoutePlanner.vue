<template>
  <section class="route-planner" aria-label="Route itinerary">
    <div class="route-actions route-heading">
      <h3>Route itinerary</h3>
      <button v-if="draft.stops.length || savedRoute" type="button" class="route-button" :disabled="busy" @click="loadRoute()">New route</button>
    </div>
    <div class="route-identity">
      <label class="route-field">Itinerary name
        <input v-model.trim="draft.name" maxlength="120" placeholder="Corfu day trip" />
      </label>
      <ThemedPicker :model-value="draft.mode" :options="modes" label="Travel mode" :disabled="busy" @update:model-value="changeMode" />
    </div>
    <div class="route-actions">
      <button v-if="draft.stops.length < maxRouteStops" type="button" class="route-button" :disabled="busy"
        :aria-expanded="adding" @click="adding = !adding">Add stop</button>
      <button v-if="draft.stops.length < maxRouteStops" type="button" class="route-button" :disabled="busy"
        :aria-pressed="pickingOnMap" @click="toggleMapPick">{{ pickingOnMap ? "Cancel map pick" : "Pick on map" }}</button>
      <button v-if="draft.stops.length" type="button" class="route-button" @click="emit('fit')">Fit route</button>
    </div>
    <p v-if="pickingOnMap" class="route-note" role="status">Click the map to add a stop.</p>
    <div v-if="adding" class="route-section">
      <KanbanPlaceSearch :offline="offline" :local-places="places" show-saved auto-focus
        @choose="addSearchStop" />
    </div>
    <p v-if="!draft.stops.length" class="route-note">Add a start and a destination to calculate a route.</p>
    <p v-else-if="destinationStopId && draft.stops.length === 1" class="route-note">Add a starting point to get directions to this pin.</p>
    <ol v-if="draft.stops.length" class="route-stops" aria-label="Route stops">
      <li v-for="(stop, index) in draft.stops" :key="stop.id" class="route-stop"
        :class="{ 'route-stop-selected': selectedStopId === stop.id, 'route-stop-target': dragTarget === stop.id }"
        @dragover.prevent="markDropTarget(stop.id)" @drop.prevent="dropStop(index)">
        <span class="stop-number">{{ index + 1 }}</span>
        <button type="button" class="route-stop-name" :aria-pressed="selectedStopId === stop.id" @click="selectStop(stop.id)">
          <strong>{{ stop.name }}</strong>
          <small v-if="timing && timing.stops[index]?.arrival !== undefined">
            {{ index ? 'Arrive' : 'Start' }} {{ formatRouteTime(timing.stops[index]!.arrival!, timing.start) }}
          </small>
          <small v-else-if="index && draft.estimate?.legs[index - 1]">
            {{ formatRouteDuration(draft.estimate.legs[index - 1].duration) }} from previous stop
          </small>
        </button>
        <button type="button" class="route-button route-reorder" :disabled="busy || draft.stops.length < 2"
          :draggable="!busy && draft.stops.length > 1" :aria-label="`Reorder ${stop.name}`"
          title="Drag to reorder. Use Up and Down on the keyboard."
          @dragstart="startDrag($event, stop.id)" @dragend="resetDrag" @keydown.up.prevent="moveStop(index, -1)"
          @keydown.down.prevent="moveStop(index, 1)">
          <PhDotsSixVertical class="size-4" aria-hidden="true" />
        </button>
      </li>
    </ol>

    <details class="route-section" :open="timingExpanded" @toggle="toggleTiming">
      <summary>Route timing</summary>
      <div class="route-fields">
        <KanbanRouteDateField label="Start at first stop" :model-value="draft.startsAt" with-time :disabled="busy"
          :open="datePicker === 'start'" @update:open="toggleDatePicker('start', $event)" @update:model-value="setStart" />
        <KanbanRouteDateField v-if="draft.startsAt" label="Finish by (optional)" :model-value="draft.finishBy"
          :seed="draft.startsAt" with-time :disabled="busy" :open="datePicker === 'finish'"
          @update:open="toggleDatePicker('finish', $event)" @update:model-value="draft.finishBy = $event" />
        <p class="route-note">Times use this device’s time zone. Select a stop to enter how long you’ll stay.</p>
        <p v-if="finishBeforeStart" role="alert">Finish-by time must be after or equal to the start.</p>
      </div>
    </details>

    <section v-if="selectedStop" ref="stopDetails" class="route-section route-fields" aria-label="Selected stop">
      <div class="route-actions route-heading">
        <h4>{{ selectedStop.name }}</h4>
        <button type="button" class="route-button" aria-label="Close stop details" @click="selectStop('')">Close</button>
      </div>
      <label class="route-field">Stop name
        <input :value="selectedStop.name" maxlength="120" :disabled="busy" @change="renameStop(selectedStop, $event)" />
      </label>
      <div class="route-actions">
        <button type="button" class="route-button" :disabled="busy || selectedIndex === 0" @click="moveStop(selectedIndex, -1)">Move up</button>
        <button type="button" class="route-button" :disabled="busy || selectedIndex === draft.stops.length - 1" @click="moveStop(selectedIndex, 1)">Move down</button>
        <button type="button" class="route-button" :disabled="busy" @click="removeStop(selectedIndex)">Remove stop</button>
      </div>
      <label v-if="timing" class="route-field">Stay at {{ selectedStop.name }} (minutes)
        <input type="number" step="1" min="0" :max="maxStayMinutes" :value="selectedStop.stayMinutes ?? ''" :disabled="busy"
          placeholder="0" @change="setStay(selectedStop, $event)" />
      </label>
      <p v-if="routeDateConflict(timing?.stops[selectedIndex]?.arrival, selectedStop.visitDate ?? linkedVisitDate(selectedStop))" class="route-date-conflict">
        Estimated arrival is on a different day from the visit date.
      </p>
      <KanbanRouteDateField :label="`Visit date for ${selectedStop.name}`" :model-value="selectedStop.visitDate"
        :fallback="linkedVisitDate(selectedStop)" :disabled="busy" :open="datePicker === selectedStop.id"
        @update:open="toggleDatePicker(selectedStop.id, $event)" @update:model-value="selectedStop.visitDate = $event" />
      <details :open="weatherOpen" @toggle="weatherOpen = ($event.target as HTMLDetailsElement).open">
        <summary>Weather</summary>
        <KanbanPlaceWeather v-if="weatherOpen" :key="selectedStop.id" :active="active"
          :lat="selectedStop.lat" :lng="selectedStop.lng" :date="selectedStop.visitDate ?? linkedVisitDate(selectedStop)" />
      </details>
    </section>

    <details v-if="savedRoute && !hasChanges && columns.length" class="route-section">
      <summary>Create cards</summary>
      <div class="route-fields">
        <p v-if="!cardPreview.length" role="status">All stops already have cards on this board.</p>
        <template v-else>
          <ThemedPicker v-model="destination" :options="columnOptions" label="Destination list" />
          <ol class="route-card-preview" aria-label="Cards to create">
            <li v-for="stop in cardPreview" :key="stop.id">{{ stop.name }}</li>
          </ol>
          <button type="button" class="route-button" :disabled="!destination || destination === 'none'" @click="createCards">
            Create {{ cardPreview.length }} {{ cardPreview.length === 1 ? "card" : "cards" }}
          </button>
        </template>
      </div>
    </details>

    <footer class="route-footer">
      <p v-if="draft.estimate" class="route-totals" role="status">
        {{ formatRouteDistance(draft.estimate.distance) }}, {{ formatRouteDuration(draft.estimate.duration) }}
      </p>
      <KanbanRouteTimingSummary v-if="!finishBeforeStart" :timing="timing" />
      <p v-if="routeError" role="alert">{{ routeError }}</p>
      <div class="route-actions">
        <button type="button" class="route-button" :class="{ 'route-primary': !draft.estimate }"
          :disabled="offline || busy || draft.stops.length < 2" @click="calculate">{{ busy ? "Calculating…" : "Calculate route" }}</button>
        <button type="button" class="route-button" :class="{ 'route-primary': draft.estimate }" :disabled="busy || !canSave" @click="saveRoute">Save itinerary</button>
      </div>
      <p v-if="offline" class="route-note">Go online to calculate a new route.</p>
      <p v-else class="route-note">Calculate route sends the stop coordinates to FOSSGIS. The saved itinerary stays on this board.</p>
      <p v-if="savedRoute && !hasChanges" class="route-note" role="status">Itinerary saved.</p>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { calculateRouteTiming, formatRouteTime, maxStayMinutes, routeDateConflict } from "@/utils/routeTiming";
import { PhDotsSixVertical } from "@phosphor-icons/vue";
import { cardVisitDate } from "@/utils/placeWeather";
import { generateUniqueID } from "@/utils/idGenerator";
import { calculateBoardRoute, formatRouteDistance, formatRouteDuration, maxRouteStops, routeModeLabel } from "@/utils/boardRoutes";
import type { BoardPlace, BoardRoute, BoardRouteStop, Column } from "@/types/kanban-types";
import type { PlaceMatch } from "@/utils/placeSearch";

const props = defineProps<{ places: BoardPlace[]; routes: BoardRoute[]; columns: Column[]; cardIds: string[]; active: boolean; offline?: boolean }>();
const emit = defineEmits<{
  preview: [route: BoardRoute | null];
  "pick-map": [active: boolean];
  "select-stop": [id: string];
  fit: [];
  save: [route: BoardRoute];
  "create-cards": [routeId: string, columnId: string];
}>();

function emptyRoute(): BoardRoute {
  return { id: generateUniqueID(), name: "", mode: "driving", stops: [] };
}

const draft = ref<BoardRoute>(emptyRoute());
const destinationStopId = ref("");
const busy = ref(false);
const routeError = ref("");
const timingExpanded = ref(false);
const datePicker = ref("");
const timing = computed(() => calculateRouteTiming(draft.value));
const finishBeforeStart = computed(() => Boolean(draft.value.finishBy && draft.value.startsAt &&
  Date.parse(draft.value.finishBy) < Date.parse(draft.value.startsAt)));

function toggleTiming(event: Event) {
  timingExpanded.value = (event.target as HTMLDetailsElement).open;
  if (!timingExpanded.value && (datePicker.value === "start" || datePicker.value === "finish")) datePicker.value = "";
}

function toggleDatePicker(id: string, open: boolean) {
  if (open) datePicker.value = id;
  else if (datePicker.value === id) datePicker.value = "";
}

function setStart(value?: string) {
  draft.value.startsAt = value;
  if (!value) draft.value.finishBy = undefined;
}

function renameStop(stop: BoardRouteStop, event: Event) {
  const input = event.target as HTMLInputElement;
  const name = input.value.trim().slice(0, 120);
  if (name) stop.name = name;
  input.value = stop.name;
}
function setStay(stop: BoardRouteStop, event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.validity.valid) {
    input.reportValidity();
    input.value = stop.stayMinutes?.toString() ?? "";
    return;
  }
  stop.stayMinutes = input.value ? input.valueAsNumber : undefined;
}
const adding = ref(false);
const pickingOnMap = ref(false);
const selectedStopId = ref("");
const stopDetails = ref<HTMLElement>();
const weatherOpen = ref(false);
const selectedIndex = computed(() => draft.value.stops.findIndex(({ id }) => id === selectedStopId.value));
const selectedStop = computed(() => draft.value.stops[selectedIndex.value]);
const dragged = ref("");
const dragTarget = ref("");
let estimateKey = "";
let lastEstimate: BoardRoute["estimate"];

function setMapPick(active: boolean) {
  pickingOnMap.value = active;
  emit("pick-map", active);
}
function toggleMapPick() {
  setMapPick(!pickingOnMap.value);
}
function focusStop(id: string) {
  selectStop(id);
}
function selectStop(id: string) {
  if (datePicker.value === selectedStopId.value) datePicker.value = "";
  selectedStopId.value = id;
  weatherOpen.value = false;
  emit("select-stop", id);
  if (id) void nextTick(() => stopDetails.value?.scrollIntoView({ block: "nearest" }));
}
function startDrag(event: DragEvent, id: string) {
  if (busy.value || !event.dataTransfer) return;
  dragged.value = id;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", id);
}
function markDropTarget(id: string) {
  if (dragged.value && dragged.value !== id) dragTarget.value = id;
}
function resetDrag() {
  dragged.value = "";
  dragTarget.value = "";
}
function dropStop(index: number) {
  const from = draft.value.stops.findIndex((stop) => stop.id === dragged.value);
  resetDrag();
  if (from >= 0 && from !== index) moveStop(from, index - from);
}

const destination = ref("none");
let mounted = true;
const modes = [{ value: "driving", label: routeModeLabel.driving }, { value: "walking", label: routeModeLabel.walking }];
const columnOptions = computed(() => [
  { value: "none", label: "Choose a destination list" },
  ...props.columns.map((column) => ({ value: `list:${column.id}`, label: column.title })),
]);
const savedRoute = computed(() => props.routes.find((route) => route.id === draft.value.id));

const hasChanges = computed(() => {
  const saved = savedRoute.value;
  return !saved || saved.name !== draft.value.name || saved.mode !== draft.value.mode ||
    saved.estimate !== draft.value.estimate || saved.importedPath !== draft.value.importedPath || saved.startsAt !== draft.value.startsAt || saved.finishBy !== draft.value.finishBy ||
    saved.stops.length !== draft.value.stops.length ||
    saved.stops.some((stop, index) => {
      const current = draft.value.stops[index];
      return stop.id !== current?.id || stop.name !== current?.name || stop.visitDate !== current?.visitDate || stop.stayMinutes !== current?.stayMinutes;
    });
});
const canSave = computed(() => draft.value.name.trim() && draft.value.stops.length >= 2 && hasChanges.value && !finishBeforeStart.value);
const cardsById = computed(() => new Map(props.columns.flatMap((column) =>
  column.cards.filter((card) => card.id).map((card) => [card.id!, card] as const)
)));

function linkedVisitDate(stop: BoardRouteStop) {
  const cardId = stop.cardId ?? props.places.find((place) => place.id === stop.placeId)?.cardId;
  return cardId ? cardVisitDate(cardsById.value.get(cardId)) : undefined;
}

const existingCardIds = computed(() => new Set(props.cardIds));
const cardPreview = computed(() => (savedRoute.value?.stops ?? []).filter((stop) => {
  const linkedId = props.places.find((place) => place.id === stop.placeId)?.cardId;
  return ![stop.cardId, linkedId].some((id) => id && existingCardIds.value.has(id));
}));

function loadRoute(route?: BoardRoute) {
  destinationStopId.value = "";
  draft.value = route ? { ...route, stops: route.stops.map((stop) => ({ ...stop })) } : emptyRoute();
  routeError.value = "";
  datePicker.value = "";
  timingExpanded.value = Boolean(route?.startsAt);
  adding.value = false;
  setMapPick(false);
  selectStop("");
  estimateKey = route?.estimate ? routeInputKey() : "";
  lastEstimate = route?.estimate ? draft.value.estimate : undefined;
}

function routeInputKey() {
  return JSON.stringify([draft.value.mode, draft.value.stops.map(({ lat, lng }) => [lat, lng])]);
}

function invalidateEstimate(preserveTrack = false) {
  draft.value.estimate = routeInputKey() === estimateKey ? lastEstimate : undefined;
  if (!preserveTrack) draft.value.importedPath = undefined;
  routeError.value = "";
}

function changeMode(mode: string) {
  if (mode !== "driving" && mode !== "walking") return;
  if (draft.value.mode === mode) return;
  draft.value.mode = mode;
  invalidateEstimate(true);
}

function addStop(place: Pick<BoardRouteStop, "name" | "lat" | "lng">, placeId?: string) {
  if (busy.value || draft.value.stops.length >= maxRouteStops) return;
  const stop = { id: generateUniqueID(), name: place.name, lat: place.lat, lng: place.lng,
    ...(placeId ? { placeId } : {}) };
  const stops = [...draft.value.stops];
  const before = stops.findIndex((entry) => entry.id === destinationStopId.value);
  stops.splice(before < 0 ? stops.length : before, 0, stop);
  draft.value.stops = stops;
  setMapPick(false);
  adding.value = false;
  invalidateEstimate();
}

function startDirections(place: BoardPlace) {
  if (busy.value) return;
  loadRoute();
  draft.value.name = `Directions to ${place.name}`.slice(0, 120);
  addStop(place, place.id);
  destinationStopId.value = draft.value.stops[0].id;
  adding.value = true;
}

function addSearchStop(place: PlaceMatch) {
  const saved = props.places.find((pin) => pin.name === place.name && pin.lat === place.lat && pin.lng === place.lng);
  addStop(place, saved?.id);
}

function addMapStop(point: { lng: number; lat: number }) {
  if (!pickingOnMap.value) return;
  const lat = Math.max(-85, Math.min(85, point.lat));
  addStop({ ...point, lat, name: `Map stop ${draft.value.stops.length + 1}` });
}

defineExpose({ loadRoute, startDirections, addMapStop, focusStop });

function moveStop(index: number, offset: number) {
  if (busy.value) return;
  const stops = [...draft.value.stops];
  const target = index + offset;
  if (target < 0 || target >= stops.length || index < 0 || index >= stops.length) return;
  const [stop] = stops.splice(index, 1);
  stops.splice(target, 0, stop!);
  draft.value.stops = stops;
  invalidateEstimate();
}

function removeStop(index: number) {
  if (busy.value || index < 0) return;
  if (draft.value.stops[index]?.id === selectedStopId.value) selectStop("");
  draft.value.stops = draft.value.stops.filter((_, position) => position !== index);
  invalidateEstimate();
}

async function calculate() {
  if (busy.value || draft.value.stops.length < 2) return;
  if (props.offline) return;
  const key = routeInputKey();
  if (lastEstimate && estimateKey === key && draft.value.estimate === lastEstimate) return;
  routeError.value = "";
  busy.value = true;
  try {
    const estimate = await calculateBoardRoute(draft.value.mode, draft.value.stops);
    if (mounted) {
      draft.value.importedPath = undefined;
      draft.value.estimate = estimate;
      estimateKey = key;
      lastEstimate = draft.value.estimate;
    }
  } catch (reason) {
    if (mounted) routeError.value = reason instanceof Error ? reason.message :
      typeof reason === "string" ? reason : "Could not calculate the route.";
  } finally {
    if (mounted) busy.value = false;
  }
}

function saveRoute() {
  if (!canSave.value) return;
  const previous = new Map(savedRoute.value?.stops.map((stop) => [stop.id, stop.cardId]));
  emit("save", { ...draft.value, stops: draft.value.stops.map((stop) => {
    const cardId = previous.get(stop.id) ?? stop.cardId;
    return cardId ? { ...stop, cardId } : { ...stop };
  }) });
}

function createCards() {
  if (!savedRoute.value || hasChanges.value || !cardPreview.value.length || destination.value === "none") return;
  emit("create-cards", savedRoute.value.id, destination.value.slice(5));
}

watch([() => draft.value.stops, () => draft.value.estimate, () => draft.value.importedPath], () => {
  emit("preview", draft.value.stops.length ? draft.value : null);
}, { immediate: true });

watch(() => props.active, (active) => { if (!active && pickingOnMap.value) setMapPick(false); });
onBeforeUnmount(() => { mounted = false; });
</script>

<style scoped>
/* Hallmark v2.0.0 | shape: app screen | theme: Kanri | redesign: full | signature: ordered stops with one detail panel */
/* Critique: Keep a compact stop list and route actions in view while the map stays in place. */
.route-planner { min-width: 0; display: grid; align-content: start; gap: .65rem; font-size: .875rem; }
.route-heading { justify-content: space-between; gap: .4rem; }
.route-heading h3 { font-size: 1.05rem; font-weight: 650; }
.route-heading h4 { font-weight: 650; overflow-wrap: anywhere; min-width: 0; }
.route-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; }
.route-identity, .route-field, .route-fields { display: grid; min-width: 0; gap: .4rem; }
.route-identity { grid-template-columns: minmax(0, 1fr) auto; align-items: end; }
.route-identity :deep(.kanri-picker-trigger) { min-width: 0; }
.route-section { border-top: 1px solid var(--desktop-edge); padding: .55rem 0 0; }
.route-section summary { cursor: pointer; min-height: 2rem; font-weight: 600; }
.route-field input, .route-button { min-height: 2.25rem; background: var(--elevation-1); color: var(--text); border: 1px solid var(--text-dim-3); border-radius: .4rem; padding: .25rem .55rem; }
.route-field input { width: 100%; min-width: 0; }
.route-button:hover:not(:disabled), .route-stop-name:hover { background: var(--elevation-3); }
.route-button:active:not(:disabled) { box-shadow: inset 0 0 0 1px var(--text-dim-2); }
.route-button:disabled { color: var(--text-dim-3); cursor: not-allowed; }
.route-primary:not(:disabled), .route-button[aria-pressed="true"] { background: var(--accent); color: var(--text-buttons); border-color: var(--accent); }
.route-planner :focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.route-stops { display: grid; gap: .2rem; }
.route-stop { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: .35rem; border: 1px solid transparent; border-radius: .45rem; padding: .2rem .25rem; }
.route-stop-selected { background: var(--elevation-2); border-color: var(--desktop-edge); }
.route-stop-target { border-color: var(--accent); }
.stop-number { display: grid; place-items: center; width: 1.55rem; height: 1.55rem; border: 1px solid var(--accent); border-radius: 50%; }
.route-stop-name { display: grid; align-content: center; min-height: 2.25rem; text-align: left; min-width: 0; overflow-wrap: anywhere; padding: .25rem; border-radius: .35rem; }
.route-stop-name small, .route-note { color: var(--text-dim-1); font-size: .75rem; }
.route-reorder { cursor: grab; display: grid; place-items: center; padding-inline: .35rem; }
.route-card-preview { list-style: decimal; margin-inline-start: 1.25rem; }
.route-date-conflict, .route-totals { font-weight: 650; }
.route-footer { position: sticky; bottom: -.75rem; z-index: 1; display: grid; gap: .35rem; padding: .65rem 0 .45rem; border-top: 1px solid var(--desktop-edge); background: var(--elevation-2); }
@media (max-width: 42rem) {
  .route-identity { grid-template-columns: minmax(0, 1fr); }
  .route-footer { position: static; }
}
</style>
