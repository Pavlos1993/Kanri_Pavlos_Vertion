<template>
  <section class="route-planner" aria-label="Route itinerary">
    <div class="route-actions route-heading">
      <h3 class="font-semibold">Route itinerary</h3>
      <button v-if="draft.stops.length || savedRoute" type="button" class="route-button" :disabled="busy" @click="loadRoute()">New route</button>
    </div>
    <ThemedPicker v-if="routes.length" :model-value="savedRoute ? `route:${savedRoute.id}` : 'new'"
      :options="routeOptions" :disabled="busy" label="Saved itineraries" @update:model-value="chooseSavedRoute" />
    <label class="route-field">Itinerary name
      <input v-model.trim="draft.name" maxlength="120" placeholder="Corfu day trip" />
    </label>
    <ThemedPicker :model-value="draft.mode" :options="modes" label="Travel mode" :disabled="busy" @update:model-value="changeMode" />

    <ol v-if="draft.stops.length" class="route-stops" aria-label="Route stops">
      <li v-for="(stop, index) in draft.stops" :key="stop.id">
        <span class="stop-number">{{ index + 1 }}</span>
        <div>
          <strong>{{ stop.name }}</strong>
          <small v-if="index && draft.estimate?.legs[index - 1]">
            {{ formatRouteDistance(draft.estimate.legs[index - 1].distance) }}, {{ formatRouteDuration(draft.estimate.legs[index - 1].duration) }} from previous stop
          </small>
        </div>
        <div class="route-actions stop-actions">
          <button type="button" class="route-button" :disabled="busy || index === 0" :aria-label="`Move stop ${index + 1} up`" @click="moveStop(index, -1)">↑</button>
          <button type="button" class="route-button" :disabled="busy || index === draft.stops.length - 1" :aria-label="`Move stop ${index + 1} down`" @click="moveStop(index, 1)">↓</button>
          <button type="button" class="route-button" :disabled="busy" :aria-label="`Remove stop ${index + 1}`" @click="removeStop(index)">×</button>
        </div>
        <div class="stop-weather">
          <label class="route-field">Visit date for {{ stop.name }}
            <input type="date" :value="stop.visitDate ?? linkedVisitDate(stop) ?? ''" :disabled="busy"
              @change="stop.visitDate = ($event.target as HTMLInputElement).value || undefined" />
          </label>
          <KanbanPlaceWeather :active="active" :lat="stop.lat" :lng="stop.lng" :date="stop.visitDate ?? linkedVisitDate(stop)" />
        </div>
      </li>
    </ol>
    <p v-else class="route-note">Add a starting point, then add stops in the order you want to visit them.</p>
    <p v-if="destinationStopId && draft.stops.length === 1" class="route-note">Add a starting point to get directions to this pin.</p>

    <details v-if="draft.stops.length < maxRouteStops" class="route-add" :open="adding" @toggle="adding = ($event.target as HTMLDetailsElement).open">
      <summary>Add a stop</summary>
      <div v-if="adding" class="route-add-body">
        <div v-if="places.length" class="route-actions">
          <ThemedPicker v-model="chosenPin" :options="pinOptions" label="Choose a saved pin" :disabled="busy" />
          <button type="button" class="route-button" :disabled="!chosenPin || chosenPin === 'none' || busy" @click="addSavedPin">Add pin</button>
        </div>
        <KanbanPlaceSearch :offline="offline" :local-places="places" @choose="chosenSearch = $event" @clear="chosenSearch = undefined" />
        <button v-if="chosenSearch" type="button" class="route-button" :disabled="busy" @click="addStop(chosenSearch)">Add {{ chosenSearch.name }} to route</button>
      </div>
    </details>
    <p v-else class="route-note">This itinerary has the maximum of {{ maxRouteStops }} stops.</p>

    <p v-if="draft.estimate" class="route-totals" role="status">
      {{ formatRouteDistance(draft.estimate.distance) }}, about {{ formatRouteDuration(draft.estimate.duration) }}
    </p>
    <p v-if="routeError" role="alert">{{ routeError }}</p>
    <div class="route-actions">
      <button type="button" class="route-button route-primary" :disabled="offline || busy || draft.stops.length < 2" @click="calculate">
        {{ busy ? "Calculating…" : "Calculate route" }}
      </button>
      <button type="button" class="route-button" :disabled="busy || !canSave" @click="saveRoute">Save itinerary</button>
    </div>
    <p v-if="offline" class="route-note">Saved routes are available offline. Go online to calculate a new route.</p>
    <p v-else class="route-note">Calculate route sends the stop coordinates to FOSSGIS. The saved itinerary stays on this board.</p>
    <p v-if="savedRoute && !hasChanges" class="route-note" role="status">Itinerary saved.</p>

    <details v-if="savedRoute && !hasChanges && columns.length" class="route-add">
      <summary>Create cards</summary>
      <div class="route-add-body">
        <p v-if="!cardPreview.length" role="status">All stops already have cards on this board.</p>
        <template v-else>
          <ThemedPicker v-model="destination" :options="columnOptions" label="Destination list" />
          <ol class="route-card-preview" aria-label="Cards to create">
            <li v-for="stop in cardPreview" :key="stop.id">{{ stop.name }}</li>
          </ol>
          <p class="route-note">Cards are added in route order. Estimated travel time is included when available.</p>
          <button type="button" class="route-button route-primary" :disabled="!destination || destination === 'none'" @click="createCards">
            Create {{ cardPreview.length }} {{ cardPreview.length === 1 ? "card" : "cards" }}
          </button>
        </template>
      </div>
    </details>
  </section>
</template>

<script setup lang="ts">
import { cardVisitDate } from "@/utils/placeWeather";
import { generateUniqueID } from "@/utils/idGenerator";
import { calculateBoardRoute, formatRouteDistance, formatRouteDuration, maxRouteStops, routeModeLabel } from "@/utils/boardRoutes";
import type { BoardPlace, BoardRoute, BoardRouteStop, Column } from "@/types/kanban-types";
import type { PlaceMatch } from "@/utils/placeSearch";

const props = defineProps<{ places: BoardPlace[]; routes: BoardRoute[]; columns: Column[]; cardIds: string[]; active: boolean; offline?: boolean }>();
const emit = defineEmits<{
  preview: [route: BoardRoute | null];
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
const adding = ref(false);
const chosenPin = ref("none");
const chosenSearch = ref<PlaceMatch>();
const destination = ref("none");
let mounted = true;
const modes = [{ value: "driving", label: routeModeLabel.driving }, { value: "walking", label: routeModeLabel.walking }];
const routeOptions = computed(() => [
  { value: "new", label: "New itinerary" },
  ...props.routes.map((route) => ({ value: `route:${route.id}`, label: route.name })),
]);
const pinOptions = computed(() => [
  { value: "none", label: "Choose a saved pin" },
  ...props.places.map((place) => ({ value: `pin:${place.id}`, label: place.name })),
]);
const columnOptions = computed(() => [
  { value: "none", label: "Choose a destination list" },
  ...props.columns.map((column) => ({ value: `list:${column.id}`, label: column.title })),
]);
const savedRoute = computed(() => props.routes.find((route) => route.id === draft.value.id));

const hasChanges = computed(() => {
  const saved = savedRoute.value;
  return !saved || saved.name !== draft.value.name || saved.mode !== draft.value.mode ||
    saved.estimate !== draft.value.estimate ||
    saved.stops.length !== draft.value.stops.length ||
    saved.stops.some((stop, index) => {
      const current = draft.value.stops[index];
      return stop.id !== current?.id || stop.visitDate !== current?.visitDate;
    });
});
const canSave = computed(() => draft.value.name.trim() && draft.value.stops.length >= 2 && hasChanges.value);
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
  adding.value = false;
  chosenPin.value = "none";
  chosenSearch.value = undefined;
}

function chooseSavedRoute(value: string) {
  loadRoute(props.routes.find((route) => value === `route:${route.id}`));
}

function invalidateEstimate() {
  draft.value.estimate = undefined;
  routeError.value = "";
}

function changeMode(mode: string) {
  if (mode !== "driving" && mode !== "walking") return;
  draft.value.mode = mode;
  invalidateEstimate();
}

function addStop(place: Pick<BoardRouteStop, "name" | "lat" | "lng">, placeId?: string) {
  if (busy.value || draft.value.stops.length >= maxRouteStops) return;
  const stop = { id: generateUniqueID(), name: place.name, lat: place.lat, lng: place.lng,
    ...(placeId ? { placeId } : {}) };
  const stops = [...draft.value.stops];
  const before = stops.findIndex((entry) => entry.id === destinationStopId.value);
  stops.splice(before < 0 ? stops.length : before, 0, stop);
  draft.value.stops = stops;
  chosenPin.value = "none";
  chosenSearch.value = undefined;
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

defineExpose({ loadRoute, startDirections });

function addSavedPin() {
  const pin = props.places.find((place) => chosenPin.value === `pin:${place.id}`);
  if (pin) addStop(pin, pin.id);
}

function moveStop(index: number, offset: -1 | 1) {
  const stops = [...draft.value.stops];
  const target = index + offset;
  if (target < 0 || target >= stops.length) return;
  [stops[index], stops[target]] = [stops[target], stops[index]];
  draft.value.stops = stops;
  invalidateEstimate();
}

function removeStop(index: number) {
  draft.value.stops = draft.value.stops.filter((_, position) => position !== index);
  invalidateEstimate();
}

async function calculate() {
  if (busy.value || draft.value.stops.length < 2) return;
  routeError.value = "";
  busy.value = true;
  try {
    const estimate = await calculateBoardRoute(draft.value.mode, draft.value.stops);
    if (mounted) draft.value.estimate = estimate;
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

watch([() => draft.value.stops, () => draft.value.estimate], () => {
  emit("preview", draft.value.stops.length ? draft.value : null);
}, { immediate: true });

onBeforeUnmount(() => { mounted = false; });
</script>

<style scoped>
/* Hallmark v2.0.0 | shape: app screen | theme: Kanri | signature: numbered itinerary */
/* Critique: Keep reordering and travel estimates beside each stop. */
.route-planner { min-width: 0; display: grid; gap: 0.65rem; font-size: 0.875rem; }
.route-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
.route-heading { justify-content: space-between; }
.route-field, .route-add-body { display: grid; gap: 0.45rem; }
.route-field input, .route-button { min-height: 2.25rem; background: var(--elevation-1); color: var(--text); border: 1px solid var(--desktop-edge); border-radius: 0.4rem; padding: 0.25rem 0.5rem; }
.route-field input { width: 100%; }
.route-button:hover:not(:disabled) { background: var(--elevation-3); }
.route-button:active:not(:disabled) { box-shadow: inset 0 0 0 1px var(--text-dim-3); }
.route-button:disabled { background: var(--elevation-1); color: var(--text-dim-3); cursor: not-allowed; }
.route-primary:not(:disabled) { background: var(--accent); color: var(--text-buttons); }
.route-planner :is(input, button, summary):focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.route-stops { display: grid; gap: 0.35rem; }
.route-stops li { display: grid; align-items: center; grid-template-columns: auto minmax(0, 1fr) auto; gap: 0.4rem; border-bottom: 1px solid var(--desktop-edge); padding: 0.35rem 0; overflow-wrap: anywhere; }
.stop-number { display: grid; place-items: center; width: 1.65rem; height: 1.65rem; border: 1px solid var(--accent); border-radius: 50%; }
.route-stops small { display: block; color: var(--text-dim-1); }
.stop-weather { grid-column: 2 / -1; display: grid; gap: 0.35rem; padding-bottom: 0.25rem; }
.stop-actions { flex-wrap: nowrap; gap: 0.2rem; }
.stop-actions .route-button { min-width: 1.75rem; }
.route-add { border: 1px solid var(--desktop-edge); border-radius: 0.45rem; padding: 0.4rem 0.6rem; }
.route-add summary { cursor: pointer; min-height: 1.5rem; }
.route-add-body { margin-top: 0.35rem; }
.route-card-preview { list-style: decimal; margin-inline-start: 1.25rem; }
.route-note { color: var(--text-dim-1); font-size: 0.75rem; }
.route-totals { font-size: 1rem; font-weight: 650; }
</style>
