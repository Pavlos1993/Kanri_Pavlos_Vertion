<template>
  <section class="board-map bg-elevation-1 text-normal" aria-labelledby="board-map-title">
    <header class="map-header">
      <h2 id="board-map-title"><PhMapTrifold aria-hidden="true" /> Map</h2>
      <input ref="gpxInput" type="file" accept=".gpx,application/gpx+xml" class="sr-only" tabindex="-1"
        aria-label="Choose a GPX file" @change="importGpx" />
      <div class="map-actions">
        <button v-if="!planning" type="button" class="map-button" :aria-pressed="browsingRoutes" @click="toggleSavedRoutes">
          <PhBookmarkSimple aria-hidden="true" /> Saved routes
        </button>
        <button type="button" class="map-button" :class="{ 'map-primary': !planning }" :aria-pressed="planning" @click="togglePlanner">
          <PhPath aria-hidden="true" /> {{ planning ? "Back to places" : "Plan route" }}
        </button>
        <details ref="mapActions" class="map-more">
          <summary class="map-button">Map tools</summary>
          <div class="map-more-menu" @click="closeMapActions">
            <button v-if="!planning" type="button" class="map-button" :disabled="gpxBusy" @click="gpxInput?.click()">Import GPX</button>
            <button v-if="!planning && !browsingRoutes && visiblePlaces.length" type="button" class="map-button" :disabled="gpxBusy" @click="exportGpx()">Export pins GPX</button>
            <template v-if="browsingRoutes && savedRoute">
              <button type="button" class="map-button" :disabled="exportingTrip" @click="exportTrip">Export trip PDF</button>
              <button type="button" class="map-button" :disabled="gpxBusy" @click="exportGpx(savedRoute)">Export route GPX</button>
              <button type="button" class="map-button" :disabled="offlineMap || loading || downloadingMap" @click="saveRouteMap(savedRoute)">Download trip map</button>
            </template>
            <button type="button" class="map-button" :disabled="downloadingMap || loading || offlineMap || activeStyle !== 'light'" @click="saveOfflineArea">Download area</button>
            <button v-if="greeceAvailable" type="button" class="map-button" :disabled="downloadingMap || loading" @click="openOfflineGreece">Greece offline</button>
          </div>
        </details>
      </div>
    </header>
    <div class="map-layout">
      <div class="map-stage">
        <div class="map-tools" aria-label="Map controls" role="group">
          <ThemedPicker :model-value="activeStyle" :options="[...mapStyles]" label="Map style"
            :disabled="loading || downloadingMap || offlineMap" @update:model-value="changeMapStyle" />
          <div class="map-actions">
            <button type="button" class="map-button" :disabled="downloadingMap || loading" :aria-pressed="offlineMap" @click="toggleOfflineMap">Offline map</button>
          </div>
        </div>
        <div ref="mapTarget" class="map-canvas" :class="{ 'map-pick-active': pickingRouteStop }" tabindex="0" aria-label="Interactive map" />
        <p v-if="offlineMessage" role="status">{{ offlineMessage }}</p>
        <p v-if="loading" role="status">Loading map…</p>
        <p v-else-if="mapError" role="alert">
          {{ mapError }} <button type="button" class="map-button" @click="loadBasemap">Retry</button>
        </p>
        <p v-if="editing && !planning" class="text-dim-1">Choose a search result or click the map to position the pin.</p>
        <p class="map-credit">
          <template v-if="activeStyle === 'greece-aerial'">
            Aerial imagery © <button type="button" class="map-link" @click="openExternal('https://ktimatologio.gov.gr/CitizenWebApp/Orthophotographs_Page.aspx')">Hellenic Cadastre</button>. Greece, 2007 to 2009. Online, non-commercial viewing.
          </template>
          <template v-else-if="activeStyle === 'satellite'">
            Satellite imagery by <button type="button" class="map-link" @click="openExternal('https://nasa-gibs.github.io/gibs-api-docs/')">NASA Earthdata / GIBS</button>. Regional detail.
          </template>
          <template v-else>
            Map data © <button type="button" class="map-link" @click="openExternal('https://www.openstreetmap.org/copyright')">OpenStreetMap contributors</button>.
            Tiles by <button type="button" class="map-link" @click="openExternal('https://openfreemap.org/')">OpenFreeMap</button> and <button type="button" class="map-link" @click="openExternal('https://www.openmaptiles.org/')">OpenMapTiles</button>.
          </template>
          <template v-if="planning || browsingRoutes">
            Routing by <button type="button" class="map-link" @click="openExternal('https://routing.openstreetmap.de/about.html')">FOSSGIS</button>.
            <button type="button" class="map-link" @click="openExternal('https://www.openstreetmap.org/fixthemap')">Report a map issue</button>.
          </template>
        </p>
      </div>
      <aside class="map-sidebar" :aria-label="planning ? 'Route planning' : browsingRoutes ? 'Saved routes' : 'Board places'">
        <KanbanRoutePlanner v-if="plannerStarted" ref="routePlanner" v-show="planning" :active="planning" :places="places" :routes="routes" :columns="columns" :card-ids="cardIds" :offline="offlineMap"
          @preview="updateRouteDraft" @pick-map="pickingRouteStop = $event" @select-stop="selectRouteStop" @fit="fitRoute" @save="$emit('save-route', $event)" @create-cards="(routeId, columnId) => $emit('create-route-cards', routeId, columnId)" />
        <section v-if="browsingRoutes" class="map-form" aria-label="Saved itineraries">
          <div class="map-bar"><h3 class="font-semibold">Saved routes</h3></div>
          <p v-if="tripExportStatus" class="text-dim-1 text-sm" role="status">{{ tripExportStatus }}</p>
          <p v-if="!routes.length" class="text-dim-1">Save an itinerary in Plan route to see it here.</p>
          <ul v-else class="map-places">
            <li v-for="route in routes" :key="route.id">
              <button type="button" class="map-place" :aria-pressed="savedRouteId === route.id" @click="viewSavedRoute(route)">
                <span>{{ route.name }}<small>{{ routeModeLabel[route.mode] }}, {{ route.stops.length }} stops</small></span>
              </button>
            </li>
          </ul>
          <template v-if="savedRoute">
            <div class="map-actions">
              <button type="button" class="map-button map-primary" @click="editSavedRoute(savedRoute)">Edit route</button>
              <button type="button" class="map-button" @click="fitRoute">Fit route</button>
            </div>
            <p v-if="routeDownloadStatus" role="status">{{ routeDownloadStatus }}</p>
            <p v-if="savedCoverage" class="map-stop-time">{{ coverageDescription(savedCoverage) }}</p>
            <p v-if="!savedRoute.estimate && savedRoute.importedPath" class="map-stop-time">Imported GPX track</p>
            <p v-if="savedRoute.estimate">{{ formatRouteDistance(savedRoute.estimate.distance) }}, about {{ formatRouteDuration(savedRoute.estimate.duration) }}</p>
            <KanbanRouteTimingSummary :timing="savedTiming" />
            <ol class="map-route-stops" aria-label="Saved route stops">
              <li v-for="(stop, index) in savedRoute.stops" :key="stop.id">
                <button type="button" class="map-place" :aria-expanded="selectedRouteStop === stop.id"
                  @click="selectRouteStop(selectedRouteStop === stop.id ? '' : stop.id)">
                  <span class="map-pin-label">{{ index + 1 }}</span><strong>{{ stop.name }}</strong>
                </button>
                <p v-if="savedTiming && savedTiming.stops[index]?.arrival !== undefined" class="map-stop-time">
                  {{ index ? 'Arrive' : 'Start' }} {{ formatRouteTime(savedTiming.stops[index]!.arrival!, savedTiming.start) }}
                  <template v-if="savedTiming.stops[index]?.stay">
                    · Stay {{ formatRouteDuration(savedTiming.stops[index]!.stay * 60) }}
                  </template>
                </p>
                <p v-if="routeDateConflict(savedTiming?.stops[index]?.arrival, stop.visitDate ?? linkedVisitDate(stop))" class="map-stop-time">
                  Estimated arrival is on a different day from the visit date.
                </p>
                <KanbanPlaceWeather v-if="selectedRouteStop === stop.id" :lat="stop.lat" :lng="stop.lng" :date="stop.visitDate ?? linkedVisitDate(stop)" />
              </li>
            </ol>
          </template>
        </section>
        <form v-else-if="!planning && editing" class="map-form" @submit.prevent="savePlace">
          <h3 class="font-semibold">{{ draft.id ? "Edit place" : "New place" }}</h3>
          <KanbanPlaceSearch :offline="offlineMap" :local-places="places" @choose="previewSearchResult" />
          <label>Place name <input v-model.trim="draft.name" maxlength="120" required /></label>
          <p v-if="locationSelected" role="status">Pin location selected.</p>
          <details class="map-manual">
            <summary>Enter coordinates</summary>
            <div class="map-coordinates">
              <label>Latitude <input v-model.number="draft.lat" type="number" step="any" min="-85" max="85" /></label>
              <label>Longitude <input v-model.number="draft.lng" type="number" step="any" min="-180" max="180" /></label>
            </div>
          </details>
          <div class="map-actions">
            <button type="submit" class="map-button map-primary">Save place</button>
            <button type="button" class="map-button" @click="editing = false">Cancel</button>
            <button v-if="draft.id" type="button" class="map-button" @click="removePlace">Remove pin</button>
          </div>
          <small v-if="formError" role="alert">{{ formError }}</small>
        </form>

        <div v-else-if="!planning" class="map-form">
          <div class="map-bar">
            <h3>Places</h3>
            <button type="button" class="map-button" @click="editPlace()"><PhPlus aria-hidden="true" /> Add place</button>
          </div>
          <div class="map-tools map-place-tools">
            <ThemedPicker v-model="filter" :options="filterOptions" label="Filter by list" />
            <button v-if="visiblePlaces.length" type="button" class="map-button" @click="fitPlaces">Fit pins</button>
          </div>
          <p v-if="!visiblePlaces.length" class="text-dim-1">
            {{ places.length ? "No places match this filter." : "Add a place to drop your first pin." }}
          </p>
          <ul class="map-places">
            <li v-for="(place, index) in visiblePlaces" :key="place.id" class="map-place-entry" :class="{ 'map-place-selected': selectedId === place.id }"
              @keydown.esc="selectedId === place.id && closePlace($event)">
              <div class="map-place-heading">
                <button type="button" class="map-place" :aria-pressed="selectedId === place.id" @click="selectPlace(place, true)">
                  <span class="map-pin-label">{{ index + 1 }}</span>
                  <span>{{ place.name }}<small v-if="place.cardId && cardIndex.has(place.cardId)">{{ cardIndex.get(place.cardId)?.card.name }}</small></span>
                </button>
                <button v-if="selectedId === place.id" type="button" class="map-button map-close-place"
                  :aria-label="`Close ${place.name} place card`" title="Close place card" @click="closePlace">
                  <PhX aria-hidden="true" />
                </button>
              </div>
              <div v-if="selectedId === place.id" class="map-place-detail">
                <KanbanPlaceWeather :lat="place.lat" :lng="place.lng"
                  :dates="placeVisitDates(place, routes)" :date="cardVisitDate(selectedCard?.card)" />
                <div class="map-actions">
                  <button v-if="selectedCard" type="button" class="map-button" @click="$emit('open-card', selectedCard.columnId, selectedCard.card)">Open card</button>
                  <button type="button" class="map-button" @click="editPlace(place)">Edit place</button>
                  <button type="button" class="map-button" @click="startDirections(place)">Directions</button>
                </div>
              </div>
            </li>
          </ul>
        </div>
        <p v-if="gpxStatus" role="status">{{ gpxStatus }}</p>
        <p v-if="linkError" role="alert">{{ linkError }}</p>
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
import TileLayer from "ol/layer/Tile";
import TileWMS from "ol/source/TileWMS";
import XYZ from "ol/source/XYZ";
import VectorSource from "ol/source/Vector";
import { Circle, Fill, Stroke, Style, Text } from "ol/style";
import { fromLonLat, toLonLat, transformExtent } from "ol/proj";
import { defaults as defaultControls } from "ol/control/defaults";
import { defaults as defaultInteractions } from "ol/interaction/defaults";
import { apply } from "ol-mapbox-style";
import { PhBookmarkSimple, PhDownloadSimple, PhMapTrifold, PhPath, PhPlus, PhX } from "@phosphor-icons/vue";
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import { calculateRouteTiming, formatRouteTime, routeDateConflict } from "@/utils/routeTiming";
import { formatRouteDistance, formatRouteDuration, routeGeometry, routeModeLabel } from "@/utils/boardRoutes";
import { downloadMapArea, downloadRouteMap, mapStyleUrl, offlineMapResponse, routeMapKey } from "@/utils/offlineMaps";
import { exportBoardGpx, importBoardGpx, maxGpxBytes } from "@/utils/boardGpx";
import { generateUniqueID } from "@/utils/idGenerator";
import type { PlaceMatch } from "@/utils/placeSearch";
import { cardVisitDate, placeVisitDates, weatherConsentKey } from "@/utils/placeWeather";
import type { BoardPlace, BoardRoute, BoardRouteStop, Card, Column } from "@/types/kanban-types";

const props = defineProps<{ boardId: string; boardTitle: string; places: BoardPlace[]; routes: BoardRoute[]; columns: Column[]; cardIds: string[]; focusPlace?: { id: string } }>();
const emit = defineEmits<{
  "update:places": [places: BoardPlace[]];
  "open-card": [columnId: string, card: Card];
  "save-route": [route: BoardRoute];
  "import-gpx": [data: { places: BoardPlace[]; routes: BoardRoute[] }];
  "create-route-cards": [routeId: string, columnId: string];
}>();
const mapTarget = ref<HTMLElement>();
const filter = ref("all");
const mapActions = ref<HTMLDetailsElement>();
const pickingRouteStop = ref(false);
const selectedRouteStop = ref("");
function closeMapActions(event: MouseEvent) {
  if ((event.target as HTMLElement).closest("button") && mapActions.value) mapActions.value.open = false;
}
function selectRouteStop(id: string) {
  if (selectedRouteStop.value === id) return;
  selectedRouteStop.value = id;
  drawPins();
}
const gpxInput = ref<HTMLInputElement>();
const gpxStatus = ref("");
const gpxBusy = ref(false);
const selectedId = ref("");
const editing = ref(false);
const planning = ref(false);
const browsingRoutes = ref(false);
const savedRouteId = ref("");
const savedRoute = computed(() => props.routes.find((route) => route.id === savedRouteId.value));
const savedTiming = computed(() => savedRoute.value && calculateRouteTiming(savedRoute.value));
const routePlanner = ref<{
  loadRoute: (route?: BoardRoute) => void;
  startDirections: (place: BoardPlace) => void;
  addMapStop: (point: { lng: number; lat: number }) => void;
  focusStop: (id: string) => void;
}>();
const routeDraft = shallowRef<BoardRoute | null>(null);
const plannerStarted = ref(false);
const routePreview = shallowRef<BoardRoute | null>(null);
const formError = ref("");
const mapError = ref("");
const linkError = ref("");
const loading = ref(false);
const offlineMap = ref(false);
const mapStyles = [
  { value: "light", label: "Light" },
  { value: "street", label: "Street" },
  { value: "dark", label: "Dark" },
  { value: "satellite", label: "Satellite" },
  { value: "greece-aerial", label: "Greece aerial" },
] as const;
type MapStyle = typeof mapStyles[number]["value"];
const styleChoice = ref<MapStyle>("light");
const activeStyle = computed(() => offlineMap.value ? "light" : styleChoice.value);
const vectorStyleUrls = {
  light: mapStyleUrl,
  street: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/dark",
};
const satelliteTiles = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg";
const greeceAvailable = ref(false);
const downloadingMap = ref(false);
const offlineMessage = ref("");
const draft = reactive({ id: "", name: "", lat: "" as number | "", lng: "" as number | "", });

function linkableCards(column: Column) {
  return column.cards.filter((card) => card.id && !card.archivedAt && card.name !== "---");
}

const cardIndex = computed(() => new Map(props.columns.flatMap((column) =>
  linkableCards(column).map((card) => [card.id!, { card, columnId: column.id }] as const)
)));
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
const selectedCard = computed(() => {
  const cardId = visiblePlaces.value.find((place) => place.id === selectedId.value)?.cardId;
  return cardId ? cardIndex.value.get(cardId) : undefined;
});

function linkedStopCard(stop: BoardRouteStop) {
  const cardId = stop.cardId ?? props.places.find((place) => place.id === stop.placeId)?.cardId;
  return cardId ? cardIndex.value.get(cardId)?.card : undefined;
}

function linkedVisitDate(stop: BoardRouteStop) {
  return cardVisitDate(linkedStopCard(stop));
}

async function importGpx(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file || gpxBusy.value) return;
  gpxBusy.value = true;
  gpxStatus.value = "Reading GPX…";
  try {
    if (file.size > maxGpxBytes) throw new Error("Choose a GPX file under 8 MB.");
    const data = importBoardGpx(await file.text());
    emit("import-gpx", data);
    filter.value = "all";
    browsingRoutes.value = Boolean(data.routes.length);
    await nextTick();
    if (data.routes.length) viewSavedRoute(data.routes[0]!);
    else {
      showRoutePreview(null);
      fitPlaces();
    }
    gpxStatus.value = `Imported ${data.places.length} waypoints and ${data.routes.length} routes.`;
  } catch (reason) {
    gpxStatus.value = reason instanceof Error ? reason.message : "Could not import GPX.";
  } finally { gpxBusy.value = false; }
}

async function exportGpx(route?: BoardRoute) {
  if (gpxBusy.value) return;
  gpxBusy.value = true;
  gpxStatus.value = "";
  try {
    const name = (route?.name ?? props.boardTitle).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().slice(0, 100) || "Map";
    const path = await save({ defaultPath: `${name}.gpx`, filters: [{ name: "GPX", extensions: ["gpx"] }] });
    if (!path) return;
    await writeFile(path, new TextEncoder().encode(exportBoardGpx(route ? [] : visiblePlaces.value, route)));
    gpxStatus.value = "GPX saved.";
  } catch {
    gpxStatus.value = "Could not save GPX.";
  } finally { gpxBusy.value = false; }
}

type Coverage = Awaited<ReturnType<typeof downloadRouteMap>>;
const coverageKey = `kanri-trip-map:${props.boardId}`;
const routeCoverage = ref<Record<string, Coverage>>({});
const downloadingRouteId = ref("");
const routeDownloadStatus = ref("");
const savedCoverage = computed(() => {
  if (!savedRoute.value) return undefined;
  const coverage = routeCoverage.value[savedRoute.value.id];
  return coverage?.key === routeMapKey(savedRoute.value) ? coverage : undefined;
});
watch(savedRouteId, () => { routeDownloadStatus.value = ""; });

function coverageDescription(coverage: Coverage) {
  const data = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(coverage.bytes / 1_000_000);
  const scope = coverage.routeZoom ? `route through zoom ${coverage.routeZoom}, stops through zoom ${coverage.stopZoom}`
    : `stops through zoom ${coverage.stopZoom}`;
  return `Light map saved offline: ${scope} (about ${data} MB).`;
}

async function saveRouteMap(route: BoardRoute) {
  if (offlineMap.value || downloadingMap.value || loading.value) return;
  downloadingMap.value = true;
  downloadingRouteId.value = route.id;
  routeDownloadStatus.value = "Downloading the Light map around this trip…";
  try {
    const lightLayers = activeStyle.value === "light" ? basemap : new LayerGroup();
    if (lightLayers !== basemap) await apply(lightLayers, mapStyleUrl);
    const coverage = await downloadRouteMap(route, lightLayers);
    routeCoverage.value = { ...routeCoverage.value, [route.id]: coverage };
    try { localStorage.setItem(coverageKey, JSON.stringify(routeCoverage.value)); } catch { /* Tiles remain cached. */ }
    if (savedRouteId.value === route.id) routeDownloadStatus.value = "Trip map downloaded. Switch to Offline map to use it.";
  } catch (reason) {
    if (savedRouteId.value === route.id) routeDownloadStatus.value = reason instanceof Error ? reason.message :
      typeof reason === "string" ? reason : "Could not download the trip map.";
  } finally {
    downloadingRouteId.value = "";
    downloadingMap.value = false;
  }
}

const exportingTrip = ref(false);
const tripExportStatus = ref("");

async function exportTrip() {
  if (exportingTrip.value || !props.routes.length) return;
  exportingTrip.value = true;
  tripExportStatus.value = "";
  try {
    const title = props.boardTitle;
    const filename = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().slice(0, 100) || "Board";
    const path = await save({ defaultPath: `${filename} trip itinerary.pdf`, filters: [{ name: "PDF", extensions: ["pdf"] }] });
    if (!path) return;
    const routes = props.routes.map((route) => ({
      ...route,
      stops: route.stops.map((stop) => {
        const card = linkedStopCard(stop);
        const description = new DOMParser().parseFromString(card?.description ?? "", "text/html");
        description.querySelectorAll("script, style, template").forEach((element) => element.remove());
        description.querySelectorAll("p, div, li, br, h1, h2, h3").forEach((element) => element.after(" "));
        const notes = description.body.textContent?.replace(/\s+/g, " ").trim();
        return { ...stop, visitDate: stop.visitDate ?? cardVisitDate(card), notes };
      }),
    }));
    tripExportStatus.value = "Preparing maps and available forecasts…";
    const { makeRouteTripPdf } = await import("@/utils/routeTripPdf");
    const weatherEnabled = localStorage.getItem(weatherConsentKey) === "accepted";
    await writeFile(path, await makeRouteTripPdf(title, routes, weatherEnabled, navigator.onLine));
    tripExportStatus.value = "Trip PDF saved.";
  } catch {
    tripExportStatus.value = "Could not save the trip PDF.";
  } finally {
    exportingTrip.value = false;
  }
}

const basemap = new LayerGroup();
const pins = new VectorSource<Feature<Point>>();
const pinLayer = new VectorLayer({ source: pins, updateWhileAnimating: true });
const routeLines = new VectorSource<Feature<LineString>>();
const routeLayer = new VectorLayer({ source: routeLines });
let map: OlMap | undefined;

function readMapStyle(value: string | null) {
  return mapStyles.find((option) => option.value === value)?.value ?? "light";
}

function changeMapStyle(value: string) {
  if (offlineMap.value || loading.value || downloadingMap.value) return;
  styleChoice.value = readMapStyle(value);
  try { localStorage.setItem(`kanri-map-style:${props.boardId}`, styleChoice.value); }
  catch { /* The selected style is still active. */ }
  void loadBasemap();
}

async function loadBasemap() {
  loading.value = true;
  mapError.value = "";
  basemap.getLayers().clear();
  try {
    const style = activeStyle.value;
    if (style === "satellite") {
      const satellite = new XYZ({ url: satelliteTiles, maxZoom: 8, crossOrigin: "anonymous" });
      basemap.getLayers().push(new TileLayer({ source: satellite }));
    } else if (style === "greece-aerial") {
      const aerial = new TileWMS({
        url: "https://gis.ktimanet.gr/wms/wmsopen/wmsserver.aspx",
        projection: "EPSG:4326",
        params: { LAYERS: "BASEMAP", VERSION: "1.1.0", FORMAT: "image/png" },
        wrapX: false,
      });
      const extent = transformExtent([19.153, 32.4, 31.962, 41.625], "EPSG:4326", "EPSG:3857");
      basemap.getLayers().push(new TileLayer({ source: aerial, extent }));
    } else {
      await apply(basemap, vectorStyleUrls[style], offlineMap.value ? { transformRequest: offlineMapResponse } : undefined);
    }
    for (const layer of basemap.getLayers().getArray()) {
      if (!("getSource" in layer) || typeof layer.getSource !== "function") continue;
      const source = layer.getSource();
      source?.on("tileloaderror", () => {
        mapError.value = offlineMap.value ? "Some tiles at this zoom were not downloaded." : "Some map tiles could not load. Your places are still available.";
      });
    }
  } catch {
    mapError.value = offlineMap.value ? "No downloaded basemap is available here. Your pins and routes are still visible." : "The basemap could not load. Try Offline map if you downloaded this area.";
  } finally {
    loading.value = false;
  }
}

async function saveOfflineArea() {
  if (!map || downloadingMap.value) return;
  offlineMessage.value = "";
  downloadingMap.value = true;
  try {
    const center = map.getView().getCenter();
    const zoom = map.getView().getZoom();
    await downloadMapArea(map, basemap);
    if (center && zoom !== undefined) {
      try { localStorage.setItem(`kanri-offline-map:${props.boardId}`, JSON.stringify({ center, zoom })); }
      catch { /* The downloaded tiles are still available. */ }
    }
    offlineMessage.value = "Current area downloaded. Use Offline map to view it without a connection.";
  } catch (reason) {
    offlineMessage.value = reason instanceof Error ? reason.message :
      typeof reason === "string" ? reason : "Could not download the current area.";
  } finally {
    downloadingMap.value = false;
  }
}

function restoreDownloadedView() {
  if (!map) return;
  try {
    const value = JSON.parse(localStorage.getItem(`kanri-offline-map:${props.boardId}`) ?? "null");
    if (Array.isArray(value?.center) && value.center.length === 2 &&
        value.center.every(Number.isFinite) && Number.isFinite(value.zoom)) {
      map.getView().setCenter(value.center);
      map.getView().setZoom(value.zoom);
    }
  } catch { /* Keep the board's normal map view. */ }
}

function openOfflineGreece() {
  if (!map) return;
  const wasOffline = offlineMap.value;
  offlineMap.value = true;
  offlineMessage.value = "Showing the downloaded Greece overview.";
  map.getView().setCenter(fromLonLat([24.1, 38.8]));
  map.getView().setZoom(6.7);
  if (!wasOffline) void loadBasemap();
}

function toggleOfflineMap() {
  offlineMap.value = !offlineMap.value;
  offlineMessage.value = "";
  if (offlineMap.value) {
    if (browsingRoutes.value && savedRoute.value && savedCoverage.value) showRoutePreview(savedRoute.value);
    else restoreDownloadedView();
  }
  void loadBasemap();
}

function drawPins() {
  pins.clear();
  if (!mapTarget.value) return;
  const theme = getComputedStyle(mapTarget.value);
  const surface = theme.getPropertyValue("--elevation-1").trim();
  const text = theme.getPropertyValue("--text").trim();
  const accent = theme.getPropertyValue("--accent").trim();
  const shown = (planning.value || browsingRoutes.value) ? routePreview.value?.stops ?? [] :
    visiblePlaces.value.filter((place) => !editing.value || place.id !== draft.id);
  pins.addFeatures(shown.map((place, index) => {
    const feature = new Feature(new Point(fromLonLat([place.lng, place.lat])));
    const selected = place.id === (planning.value || browsingRoutes.value ? selectedRouteStop.value : selectedId.value);
    feature.setId(place.id);
    feature.setStyle(new Style({
      image: new Circle({ radius: selected ? 15 : 12, fill: new Fill({ color: surface }),
        stroke: new Stroke({ color: accent, width: selected ? 4 : 2 }) }),
      text: new Text({ text: String(index + 1), font: "600 12px system-ui", fill: new Fill({ color: text }) }),
      zIndex: selected ? 1 : 0,
    }));
    return feature;
  }));
  if (!planning.value && !browsingRoutes.value && editing.value && typeof draft.lat === "number" && typeof draft.lng === "number" && locationSelected.value) {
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
  selectedRouteStop.value = "";
  browsingRoutes.value = false;
  editing.value = false;
  if (planning.value) plannerStarted.value = true;
  showRoutePreview(planning.value ? routeDraft.value : null);
  if (!planning.value) fitPlaces();
}

let draftRouteId = "";
function updateRouteDraft(route: BoardRoute | null) {
  const firstView = Boolean(route && route.id !== draftRouteId);
  draftRouteId = route?.id ?? "";
  routeDraft.value = route;
  if (planning.value) showRoutePreview(route, firstView);
}

function toggleSavedRoutes() {
  browsingRoutes.value = !browsingRoutes.value;
  selectedRouteStop.value = "";
  planning.value = false;
  editing.value = false;
  if (browsingRoutes.value && !savedRoute.value) savedRouteId.value = props.routes[0]?.id ?? "";
  showRoutePreview(browsingRoutes.value ? savedRoute.value ?? null : null);
  if (!browsingRoutes.value) fitPlaces();
}

function viewSavedRoute(route: BoardRoute) {
  savedRouteId.value = route.id;
  selectedRouteStop.value = "";
  showRoutePreview(route);
}

async function editSavedRoute(route: BoardRoute) {
  togglePlanner();
  await nextTick();
  routePlanner.value?.loadRoute(route);
}

async function startDirections(place: BoardPlace) {
  togglePlanner();
  await nextTick();
  routePlanner.value?.startDirections(place);
}

let renderedStops: BoardRouteStop[] | undefined;
let renderedPath: BoardRoute["importedPath"];

function showRoutePreview(route: BoardRoute | null, fit = true) {
  routePreview.value = route;
  if (!route || renderedStops !== route.stops) {
    renderedStops = route?.stops;
    drawPins();
  }
  const path = route?.estimate?.path ?? route?.importedPath;
  if (renderedPath !== path) {
    renderedPath = path;
    routeLines.clear();
    if (path && mapTarget.value) {
      const theme = getComputedStyle(mapTarget.value);
      const line = new Feature(new LineString(path.map((coordinate) => fromLonLat(coordinate))));
      line.setStyle([
        new Style({ stroke: new Stroke({ color: theme.getPropertyValue("--text-buttons").trim(), width: 7 }) }),
        new Style({ stroke: new Stroke({ color: theme.getPropertyValue("--accent").trim(), width: 4 }) }),
      ]);
      routeLines.addFeature(line);
    }
  }
  if (fit) fitRoute();
}

function fitRoute() {
  const route = routePreview.value;
  if (!map || !route?.stops.length) return;
  const coverage = offlineMap.value ? routeCoverage.value[route.id] : undefined;
  const maxZoom = coverage?.key === routeMapKey(route) ? coverage.routeZoom ?? coverage.stopZoom ?? 15 : 15;
  const extent = routeLines.getFeatures().length ? routeLines.getExtent() : pins.getExtent();
  map.getView().fit(extent, { padding: [48, 48, 48, 48], maxZoom });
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
  if (browsingRoutes.value) toggleSavedRoutes();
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
  linkError.value = "";
  if (center) map?.getView().setCenter(fromLonLat([place.lng, place.lat]));
}

function closePlace(event: Event) {
  event.stopPropagation();
  const entry = (event.currentTarget as HTMLElement).closest(".map-place-entry");
  selectedId.value = "";
  linkError.value = "";
  entry?.querySelector<HTMLButtonElement>(".map-place")?.focus({ preventScroll: true });
}

function editPlace(place?: BoardPlace) {
  linkError.value = "";
  formError.value = "";
  Object.assign(draft, { id: place?.id ?? "", name: place?.name ?? "", lat: place?.lat ?? "",
    lng: place?.lng ?? "" });
  editing.value = true;
}

function savePlace() {
  if (!draft.name || typeof draft.lat !== "number" || typeof draft.lng !== "number" || !locationSelected.value) {
    formError.value = "Enter a name and choose a search result, click the map, or enter valid coordinates.";
    return;
  }
  const existing = props.places.find((place) => place.id === draft.id);
  const place: BoardPlace = {
    ...existing, id: draft.id || generateUniqueID(), name: draft.name, lat: draft.lat, lng: draft.lng,
  };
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
  try {
    await invoke("open_card_link", { url });
    return true;
  } catch {
    linkError.value = "Could not open your browser.";
    return false;
  }
}

watch([visiblePlaces, selectedId, editing, () => draft.lat, () => draft.lng], drawPins);
watch(filter, fitPlaces, { flush: "post" });
watch(() => props.focusPlace, focusRequestedPlace);

watch(mapTarget, (target) => {
  if (!target || map) return;
  try {
    const saved = JSON.parse(localStorage.getItem(coverageKey) ?? "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) routeCoverage.value = saved;
  } catch { /* The cache still works without its local coverage labels. */ }
  map = new OlMap({
    target,
    layers: [basemap, routeLayer, pinLayer],
    view: new View({ center: fromLonLat([0, 25]), zoom: 2, maxZoom: 19 }),
    interactions: defaultInteractions({ mouseWheelZoom: false }),
    controls: defaultControls({ attribution: false }),
  });
  map.on("singleclick", (event) => {
    if (planning.value || browsingRoutes.value) {
      if (planning.value && pickingRouteStop.value) {
        const [lng, lat] = toLonLat(event.coordinate);
        routePlanner.value?.addMapStop({ lng: Number(lng.toFixed(6)), lat: Number(lat.toFixed(6)) });
        return;
      }
      const routeHit = map?.forEachFeatureAtPixel(event.pixel, (feature) => feature.getId(), { layerFilter: (layer) => layer === pinLayer, hitTolerance: 4 });
      if (typeof routeHit === "string") {
        if (planning.value) routePlanner.value?.focusStop(routeHit);
        else selectRouteStop(routeHit);
      }
      return;
    }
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
  void invoke<boolean>("offline_greece_available").then((available) => { greeceAvailable.value = available; }).catch(() => {});
  offlineMap.value = !navigator.onLine;
  try { styleChoice.value = readMapStyle(localStorage.getItem(`kanri-map-style:${props.boardId}`)); }
  catch { /* Use the default map style. */ }
  drawPins();
  fitPlaces();
  if (offlineMap.value) restoreDownloadedView();
  void focusRequestedPlace();
  void loadBasemap();
}, { flush: "post" });

onBeforeUnmount(() => map?.dispose());
</script>

<style scoped>
/* Hallmark v2.0.0 | shape: app screen | theme: Kanri | redesign: full | signature: numbered map pins and places */
/* Critique: Keep the map dominant and make the matching place easy to find. */
/* Hallmark · waive 39b · weather terms link is inline prose · A taller terms control breaks the inline consent sentence in the selected map place. */
.board-map {
  --map-padding: 1rem;
  --map-gap: 0.75rem;
  color: var(--text);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  flex: 1;
  min-width: 0;
  min-height: 0;
  border: 1px solid var(--desktop-edge);
  border-radius: 0.75rem;
}
.map-header, .map-bar, .map-actions, .map-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.map-header, .map-bar, .map-tools { justify-content: space-between; }
.map-header { padding: 0.75rem var(--map-padding); border-bottom: 1px solid var(--desktop-edge); }
.map-header h2 { display: flex; align-items: center; gap: 0.55rem; font-size: 1.375rem; font-weight: 650; min-width: 0; overflow-wrap: break-word; text-wrap: balance; }
.map-header h2 svg { width: 1.35rem; height: 1.35rem; }
.map-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(17rem, 27%, 22rem);
}
.map-stage, .map-sidebar, .map-form { min-width: 0; display: grid; gap: var(--map-gap); }
.map-stage, .map-sidebar { padding: var(--map-padding); min-height: 0; }
.map-stage { display: flex; flex-direction: column; }
.map-canvas { flex: 1; min-height: 12rem; border-radius: 0.5rem; overflow: clip; background: var(--elevation-2); }
.map-canvas :deep(.ol-zoom) { padding: 0.125rem; background: var(--elevation-1); border-radius: 0.4rem; }
.map-canvas :deep(.ol-zoom button) { width: 2rem; height: 2rem; background: var(--elevation-2); color: var(--text); }
.map-canvas :deep(.ol-zoom button:hover) { background: var(--elevation-3); }
.map-sidebar { background: var(--elevation-2); border-inline-start: 1px solid var(--desktop-edge); border-end-end-radius: 0.75rem; align-content: start; overflow-y: auto; }
.map-sidebar h3 { font-size: 1.075rem; font-weight: 650; min-width: 0; overflow-wrap: break-word; text-wrap: balance; }
.map-form label { display: grid; gap: 0.25rem; font-size: 0.875rem; min-width: 0; }
.map-manual summary { cursor: pointer; font-size: 0.875rem; }
.map-coordinates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem; }
.map-form input, .map-button { min-height: 2.25rem; border: 1px solid var(--desktop-edge); border-radius: 0.4rem; background: var(--elevation-1); color: var(--text); padding: 0.35rem 0.6rem; font-size: 0.875rem; }
.map-form input { width: 100%; }
.map-button { display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; white-space: nowrap; }
.map-button svg { width: 1rem; height: 1rem; flex: none; }
.map-primary { background: var(--accent); color: var(--text-buttons); border-color: var(--accent); }
.map-button:hover:not(:disabled):not(.map-primary), .map-place:hover { background: var(--elevation-3); }
.map-primary:hover { filter: brightness(1.08); }
.map-button[aria-pressed="true"] { border-color: var(--accent); }
.map-button:active, .map-place:active { filter: brightness(0.9); }
.map-button:disabled { opacity: 0.55; cursor: not-allowed; }
.board-map :is(button, input, summary, .map-canvas):focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.map-place-tools { padding-block-end: 0.25rem; }
.map-places { display: grid; padding: 0.15rem; }
.map-places > li { border-top: 1px solid var(--desktop-edge); }
.map-place { text-align: left; width: 100%; border-radius: 0.35rem; padding: 0.65rem 0.45rem; display: flex; align-items: center; gap: 0.6rem; min-height: 2.75rem; overflow-wrap: anywhere; }
.map-place[aria-pressed="true"] { font-weight: 650; }
.map-place small { display: block; color: var(--text-dim-1); font-weight: 400; }
.map-pin-label { flex-shrink: 0; width: 1.65rem; height: 1.65rem; display: grid; place-items: center; border: 1px solid var(--accent); border-radius: 50%; font-variant-numeric: tabular-nums; }
.map-place-selected { background: var(--elevation-1); border-inline-start: 2px solid var(--accent); }
.map-route-stops { list-style: none; overflow-wrap: anywhere; display: grid; gap: .25rem; }
.map-route-stops .map-stop-time { margin-inline-start: 2rem; }
.map-credit { font-size: 0.75rem; color: var(--text-dim-1); }
.map-link { display: inline-flex; min-height: 2rem; align-items: center; white-space: nowrap; text-decoration: underline; }
.map-place-heading { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.35rem; align-items: center; }
.map-close-place { width: 2.25rem; padding: 0; margin-inline-end: 0.35rem; }
.map-place-detail { display: grid; gap: 0.55rem; padding: 0 0.5rem 0.65rem; }
.map-place-detail :deep(.weather) { background: var(--elevation-1); border: 0; border-top: 1px solid var(--desktop-edge); border-radius: 0; padding: 0.55rem 0; }
.map-place-detail :deep(.weather-button) { padding-inline: 0.55rem; }
@media (max-width: 54rem) {
  .map-layout { grid-template-columns: minmax(0, 1fr); }
  .map-sidebar { border-inline-start: 0; border-top: 1px solid var(--desktop-edge); border-end-start-radius: 0.75rem; }
  .map-canvas { flex: none; height: clamp(16rem, 46dvh, 30rem); }
  .map-sidebar { overflow: visible; }
}
@media (max-width: 32rem) {
  .board-map { --map-padding: 0.7rem; }
}
.map-stop-time { font-variant-numeric: tabular-nums; color: var(--text-dim-1); }
.map-more { position: relative; }
.map-more > summary { cursor: pointer; list-style: none; }
.map-more > summary::-webkit-details-marker { display: none; }
.map-more-menu { position: absolute; inset: calc(100% + .35rem) 0 auto auto; z-index: 20; display: grid; min-width: 11rem; gap: .25rem; padding: .35rem; background: var(--elevation-2); border: 1px solid var(--desktop-edge); border-radius: .5rem; box-shadow: var(--desktop-shadow); }
.map-more-menu button { justify-content: flex-start; }
.map-pick-active :deep(.ol-viewport) { cursor: crosshair; }
</style>
