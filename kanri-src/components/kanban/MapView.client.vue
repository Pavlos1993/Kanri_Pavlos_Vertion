<template>
  <section class="board-map bg-elevation-1 text-normal" aria-labelledby="board-map-title">
    <header class="map-bar">
      <h2 id="board-map-title" class="text-xl font-semibold">Map</h2>
      <div class="map-actions">
        <button v-if="!planning" type="button" class="map-button" @click="editPlace()">Add place</button>
        <button type="button" class="map-button" :aria-pressed="planning" @click="togglePlanner">
          {{ planning ? "Back to places" : "Plan route" }}
        </button>
      </div>
    </header>
    <div class="map-layout">
      <div>
        <div ref="mapTarget" class="map-canvas" tabindex="0" aria-label="Interactive map" />
        <p v-if="loading" role="status">Loading map…</p>
        <p v-else-if="mapError" role="alert">
          {{ mapError }} <button type="button" class="map-button" @click="loadBasemap">Retry</button>
        </p>
        <p v-if="editing && !planning" class="text-dim-1">Choose a search result or click the map to position the pin.</p>
        <p class="map-credit">
          Map data © <button type="button" class="map-link" @click="openExternal('https://www.openstreetmap.org/copyright')">OpenStreetMap contributors</button>.
          Tiles by <button type="button" class="map-link" @click="openExternal('https://openfreemap.org/')">OpenFreeMap</button> and <button type="button" class="map-link" @click="openExternal('https://www.openmaptiles.org/')">OpenMapTiles</button>.
          <template v-if="planning">
            Routing by <button type="button" class="map-link" @click="openExternal('https://routing.openstreetmap.de/about.html')">FOSSGIS</button>.
            <button type="button" class="map-link" @click="openExternal('https://www.openstreetmap.org/fixthemap')">Report a map issue</button>.
          </template>
        </p>
      </div>
      <aside class="map-sidebar" :aria-label="planning ? 'Route planning' : 'Board places'">
        <KanbanRoutePlanner v-if="plannerStarted" v-show="planning" :places="places" :routes="routes" :columns="columns" :card-ids="cardIds"
          @preview="showRoutePreview" @save="$emit('save-route', $event)" @create-cards="(routeId, columnId) => $emit('create-route-cards', routeId, columnId)" />
        <form v-if="!planning && editing" class="map-form" @submit.prevent="savePlace">
          <h3 class="font-semibold">{{ draft.id ? "Edit place" : "New place" }}</h3>
          <KanbanPlaceSearch @choose="previewSearchResult" />
          <label>Place name <input v-model.trim="draft.name" maxlength="120" required /></label>
          <p v-if="locationSelected" role="status">Pin location selected.</p>
          <details class="map-manual">
            <summary>Enter coordinates</summary>
            <div class="map-coordinates">
              <label>Latitude <input v-model.number="draft.lat" type="number" step="any" min="-85" max="85" /></label>
              <label>Longitude <input v-model.number="draft.lng" type="number" step="any" min="-180" max="180" /></label>
            </div>
          </details>
          <ThemedPicker :model-value="draft.cardId ? `card:${draft.cardId}` : 'none'" :options="cardOptions"
            label="Link to a card" @update:model-value="draft.cardId = $event === 'none' ? '' : $event.slice(5)" />
          <div class="map-actions">
            <button type="submit" class="map-button map-primary">Save place</button>
            <button type="button" class="map-button" @click="editing = false">Cancel</button>
            <button v-if="draft.id" type="button" class="map-button" @click="removePlace">Remove pin</button>
          </div>
          <small v-if="formError" role="alert">{{ formError }}</small>
        </form>

        <div v-else-if="!planning" class="map-form">
          <div class="map-bar">
            <h3 class="font-semibold">Places</h3>
            <button v-if="visiblePlaces.length" type="button" class="map-button" @click="fitPlaces">Fit pins</button>
          </div>
          <ThemedPicker v-model="filter" :options="filterOptions" label="Filter by list" />
          <p v-if="!visiblePlaces.length" class="text-dim-1">
            {{ places.length ? "No places match this filter." : "Add a place to drop your first pin." }}
          </p>
          <ul class="map-places">
            <li v-for="(place, index) in visiblePlaces" :key="place.id">
              <button type="button" class="map-place" :aria-pressed="selectedId === place.id" @click="selectPlace(place, true)">
                <span class="map-pin-label">{{ index + 1 }}</span>
                <span>{{ place.name }}<small v-if="place.cardId && cardIndex.has(place.cardId)">{{ cardIndex.get(place.cardId)?.card.name }}</small></span>
              </button>
            </li>
          </ul>
          <div v-if="selectedPlace" class="map-actions">
            <button v-if="selectedCard" type="button" class="map-button map-primary" @click="$emit('open-card', selectedCard.columnId, selectedCard.card)">Open card</button>
            <button type="button" class="map-button" @click="editPlace(selectedPlace)">Edit place</button>
            <button type="button" class="map-button" @click="openDirections(selectedPlace)">Directions</button>
          </div>
        </div>
        <p v-if="linkError" role="alert">{{ linkError }}</p>
        <label v-if="directionsFallback" class="map-form">
          Directions link
          <input :value="directionsFallback" readonly @focus="($event.target as HTMLInputElement).select()" />
        </label>
      </aside>
    </div>
  </section>
</template>

<script setup lang="ts">
import "ol/ol.css";
import OlMap from "ol/Map";
import View from "ol/View";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import LineString from "ol/geom/LineString";
import LayerGroup from "ol/layer/Group";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import { Circle, Fill, Stroke, Style, Text } from "ol/style";
import { fromLonLat, toLonLat } from "ol/proj";
import { defaults as defaultControls } from "ol/control/defaults";
import { defaults as defaultInteractions } from "ol/interaction/defaults";
import { apply } from "ol-mapbox-style";
import { invoke } from "@tauri-apps/api/core";
import { generateUniqueID } from "@/utils/idGenerator";
import type { PlaceMatch } from "@/utils/placeSearch";
import type { BoardPlace, BoardRoute, Card, Column } from "@/types/kanban-types";

const props = defineProps<{ places: BoardPlace[]; routes: BoardRoute[]; columns: Column[]; cardIds: string[]; focusPlace?: { id: string } }>();
const emit = defineEmits<{
  "update:places": [places: BoardPlace[]];
  "open-card": [columnId: string, card: Card];
  "save-route": [route: BoardRoute];
  "create-route-cards": [routeId: string, columnId: string];
}>();
const mapTarget = ref<HTMLElement>();
const filter = ref("all");
const selectedId = ref("");
const editing = ref(false);
const planning = ref(false);
const plannerStarted = ref(false);
const routePreview = shallowRef<BoardRoute | null>(null);
const formError = ref("");
const mapError = ref("");
const linkError = ref("");
const directionsFallback = ref("");
const loading = ref(false);
const draft = reactive({ id: "", name: "", lat: "" as number | "", lng: "" as number | "", cardId: "" });

function linkableCards(column: Column) {
  return column.cards.filter((card) => card.id && !card.archivedAt && card.name !== "---");
}

const cardIndex = computed(() => new Map(props.columns.flatMap((column) =>
  linkableCards(column).map((card) => [card.id!, { card, columnId: column.id }] as const)
)));
const cardOptions = computed(() => [
  { value: "none", label: "No linked card" },
  ...props.columns.flatMap((column) => linkableCards(column).map((card) =>
    ({ value: `card:${card.id}`, label: `${column.title} / ${card.name}` })
  )),
]);
const filterOptions = computed(() => [
  { value: "all", label: "All places" },
  { value: "unlinked", label: "Standalone places" },
  ...props.columns.map((column) => ({ value: `list:${column.id}`, label: column.title })),
]);
const visiblePlaces = computed(() => props.places.filter((place) => {
  const columnId = place.cardId && cardIndex.value.get(place.cardId)?.columnId;
  return filter.value === "all" || (filter.value === "unlinked" ? !columnId : columnId === filter.value.slice(5));
}));
const locationSelected = computed(() => typeof draft.lat === "number" && typeof draft.lng === "number" &&
  Number.isFinite(draft.lat) && Number.isFinite(draft.lng) && Math.abs(draft.lat) <= 85 && Math.abs(draft.lng) <= 180);
const selectedPlace = computed(() => visiblePlaces.value.find((place) => place.id === selectedId.value));
const selectedCard = computed(() => selectedPlace.value?.cardId ? cardIndex.value.get(selectedPlace.value.cardId) : undefined);

const basemap = new LayerGroup();
const pins = new VectorSource<Feature<Point>>();
const pinLayer = new VectorLayer({ source: pins, updateWhileAnimating: true });
const routeLines = new VectorSource<Feature<LineString>>();
const routeLayer = new VectorLayer({ source: routeLines });
let map: OlMap | undefined;

async function loadBasemap() {
  loading.value = true;
  mapError.value = "";
  basemap.getLayers().clear();
  try {
    await apply(basemap, "https://tiles.openfreemap.org/styles/positron");
    for (const layer of basemap.getLayers().getArray()) {
      if (!("getSource" in layer) || typeof layer.getSource !== "function") continue;
      const source = layer.getSource();
      source?.on("tileloaderror", () => { mapError.value = "Some map tiles could not load. Your places are still available."; });
    }
  } catch {
    mapError.value = "The basemap could not load. Your places are still available.";
  } finally {
    loading.value = false;
  }
}

function drawPins() {
  pins.clear();
  if (!mapTarget.value) return;
  const theme = getComputedStyle(mapTarget.value);
  const surface = theme.getPropertyValue("--elevation-1").trim();
  const text = theme.getPropertyValue("--text").trim();
  const accent = theme.getPropertyValue("--accent").trim();
  const shown = planning.value ? routePreview.value?.stops ?? [] :
    visiblePlaces.value.filter((place) => !editing.value || place.id !== draft.id);
  pins.addFeatures(shown.map((place, index) => {
    const feature = new Feature(new Point(fromLonLat([place.lng, place.lat])));
    const selected = place.id === selectedId.value;
    feature.setId(place.id);
    feature.setStyle(new Style({
      image: new Circle({ radius: selected ? 15 : 12, fill: new Fill({ color: surface }),
        stroke: new Stroke({ color: accent, width: selected ? 4 : 2 }) }),
      text: new Text({ text: String(index + 1), font: "600 12px system-ui", fill: new Fill({ color: text }) }),
      zIndex: selected ? 1 : 0,
    }));
    return feature;
  }));
  if (!planning.value && editing.value && typeof draft.lat === "number" && typeof draft.lng === "number" && locationSelected.value) {
    const preview = new Feature(new Point(fromLonLat([draft.lng, draft.lat])));
    preview.setStyle(new Style({
      image: new Circle({ radius: 15, fill: new Fill({ color: surface }), stroke: new Stroke({ color: accent, width: 4 }) }),
      text: new Text({ text: "+", font: "600 14px system-ui", fill: new Fill({ color: text }) }),
      zIndex: 2,
    }));
    pins.addFeature(preview);
  }
}

function togglePlanner() {
  planning.value = !planning.value;
  if (planning.value) plannerStarted.value = true;
  editing.value = false;
  showRoutePreview(routePreview.value);
  if (!planning.value) fitPlaces();
}

function showRoutePreview(route: BoardRoute | null) {
  routePreview.value = route;
  routeLines.clear();
  drawPins();
  if (!planning.value || !map || !route || !mapTarget.value) return;
  const path = route.estimate?.path;
  if (path) {
    const theme = getComputedStyle(mapTarget.value);
    const line = new Feature(new LineString(path.map((coordinate) => fromLonLat(coordinate))));
    line.setStyle([
      new Style({ stroke: new Stroke({ color: theme.getPropertyValue("--text-buttons").trim(), width: 7 }) }),
      new Style({ stroke: new Stroke({ color: theme.getPropertyValue("--accent").trim(), width: 4 }) }),
    ]);
    routeLines.addFeature(line);
    map.getView().fit(line.getGeometry()!, { padding: [48, 48, 48, 48], maxZoom: 15 });
  } else {
    map.getView().fit(pins.getExtent(), { padding: [48, 48, 48, 48], maxZoom: 15 });
  }
}

function previewSearchResult(place: PlaceMatch) {
  Object.assign(draft, { name: place.name, lat: place.lat, lng: place.lng });
  formError.value = "";
  map?.getView().setCenter(fromLonLat([place.lng, place.lat]));
  if ((map?.getView().getZoom() ?? 0) < 14) map?.getView().setZoom(14);
}

async function focusRequestedPlace() {
  const place = props.places.find((entry) => entry.id === props.focusPlace?.id);
  if (!place || !map) return;
  if (planning.value) togglePlanner();
  filter.value = "all";
  editing.value = false;
  await nextTick();
  selectPlace(place, true);
  if ((map?.getView().getZoom() ?? 0) < 14) map?.getView().setZoom(14);
}

function fitPlaces() {
  if (map && visiblePlaces.value.length) map.getView().fit(pins.getExtent(), { padding: [48, 48, 48, 48], maxZoom: 15 });
}

function selectPlace(place: BoardPlace, center = false) {
  selectedId.value = place.id;
  directionsFallback.value = "";
  linkError.value = "";
  if (center) map?.getView().setCenter(fromLonLat([place.lng, place.lat]));
}

function editPlace(place?: BoardPlace) {
  linkError.value = "";
  formError.value = "";
  Object.assign(draft, { id: place?.id ?? "", name: place?.name ?? "", lat: place?.lat ?? "",
    lng: place?.lng ?? "", cardId: place?.cardId && cardIndex.value.has(place.cardId) ? place.cardId : "" });
  editing.value = true;
}

function savePlace() {
  if (!draft.name || typeof draft.lat !== "number" || typeof draft.lng !== "number" || !locationSelected.value) {
    formError.value = "Enter a name and choose a search result, click the map, or enter valid coordinates.";
    return;
  }
  const place: BoardPlace = { id: draft.id || generateUniqueID(), name: draft.name, lat: draft.lat, lng: draft.lng,
    ...(draft.cardId ? { cardId: draft.cardId } : {}) };
  emit("update:places", draft.id ? props.places.map((item) => item.id === draft.id ? place : item) : [...props.places, place]);
  filter.value = "all";
  selectPlace(place, true);
  if ((map?.getView().getZoom() ?? 0) < 9) map?.getView().setZoom(13);
  editing.value = false;
}

function removePlace() {
  emit("update:places", props.places.filter((place) => place.id !== draft.id));
  selectedId.value = "";
  editing.value = false;
}

async function openExternal(url: string) {
  linkError.value = "";
  directionsFallback.value = "";
  try {
    await invoke("open_card_link", { url });
    return true;
  } catch {
    linkError.value = "Could not open your browser.";
    return false;
  }
}

async function openDirections(place: BoardPlace) {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", `${place.lat},${place.lng}`);
  if (!(await openExternal(url.href)) && selectedId.value === place.id) {
    directionsFallback.value = url.href;
    linkError.value = "Could not open your browser. Copy the directions link below.";
  }
}

watch([visiblePlaces, selectedId, editing, () => draft.lat, () => draft.lng], drawPins);
watch(filter, fitPlaces, { flush: "post" });
watch(() => props.focusPlace, focusRequestedPlace);

onMounted(() => {
  if (!mapTarget.value) return;
  map = new OlMap({
    target: mapTarget.value,
    layers: [basemap, routeLayer, pinLayer],
    view: new View({ center: fromLonLat([0, 25]), zoom: 2, maxZoom: 19 }),
    interactions: defaultInteractions({ mouseWheelZoom: false }),
    controls: defaultControls({ attribution: false }),
  });
  map.on("singleclick", (event) => {
    if (planning.value) return;
    if (editing.value) {
      const [lng, lat] = toLonLat(event.coordinate);
      draft.lat = Number(Math.max(-85, Math.min(85, lat)).toFixed(6));
      draft.lng = Number(lng.toFixed(6));
      formError.value = "";
      return;
    }
    const hit = map?.forEachFeatureAtPixel(event.pixel, (feature) => feature.getId(), { layerFilter: (layer) => layer === pinLayer, hitTolerance: 4 });
    const place = visiblePlaces.value.find((entry) => entry.id === hit);
    if (place) selectPlace(place);
  });
  drawPins();
  fitPlaces();
  void focusRequestedPlace();
  void loadBasemap();
});

onBeforeUnmount(() => map?.dispose());
</script>

<style scoped>
/* Hallmark v2.0.0 | shape: app screen | theme: Kanri | signature: linked map pins */
/* Critique: Keep pins usable as a list when the basemap is unavailable. */
.board-map { max-width: 90rem; margin-inline: auto; border: 1px solid var(--desktop-edge); border-radius: 0.75rem; padding: 1rem; }
.map-bar, .map-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; }
.map-bar { justify-content: space-between; margin-block-end: 0.65rem; }
.map-layout { display: grid; gap: 1rem; grid-template-columns: minmax(0, 2fr) minmax(15rem, 1fr); align-items: start; }
.map-canvas { height: clamp(18rem, 56vh, 39rem); border-radius: 0.55rem; overflow: clip; background: var(--elevation-2); }
.map-sidebar, .map-form { min-width: 0; display: grid; gap: 0.7rem; }
.map-form label { display: grid; gap: 0.25rem; font-size: 0.875rem; min-width: 0; }
.map-manual summary { cursor: pointer; font-size: 0.875rem; }
.map-coordinates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem; }
.map-form input, .map-button { min-height: 2rem; border: 1px solid var(--desktop-edge); border-radius: 0.4rem; background: var(--elevation-2); color: var(--text); padding: 0.3rem 0.6rem; font-size: 0.875rem; }
.map-form input { width: 100%; }
.map-primary { background: var(--accent); color: var(--text-buttons); }
.map-button:hover, .map-place:hover, .map-place[aria-pressed="true"] { filter: brightness(1.15); }
.map-button:active, .map-place:active { filter: brightness(0.9); }
.board-map :is(button, input, summary, .map-canvas):focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.map-places { max-height: 15rem; overflow: auto; display: grid; gap: 0.35rem; padding: 0.2rem; }
.map-place { text-align: left; width: 100%; background: var(--elevation-2); border-radius: 0.45rem; padding: 0.4rem; display: flex; align-items: center; gap: 0.45rem; overflow-wrap: anywhere; }
.map-place[aria-pressed="true"] { box-shadow: inset 2px 0 var(--accent); }
.map-place small { display: block; color: var(--text-dim-1); }
.map-pin-label { flex-shrink: 0; width: 1.65rem; text-align: center; border: 1px solid var(--accent); border-radius: 50%; }
.map-credit { font-size: 0.75rem; color: var(--text-dim-1); }
.map-link { text-decoration: underline; }
@media (max-width: 54rem) {
  .map-layout { grid-template-columns: minmax(0, 1fr); }
}
</style>
