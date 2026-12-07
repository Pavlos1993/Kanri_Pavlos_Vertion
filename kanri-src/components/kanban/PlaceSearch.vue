<template>
  <div class="place-search">
    <label class="place-field">
      Find a place
      <input ref="searchInput" v-model.trim="query" type="search" maxlength="160" placeholder="Place or address, plus city"
        @input="resetResults" @keydown.enter.stop.prevent="search" />
    </label>
    <button class="place-control" type="button" :disabled="busy || query.length < 2" @click="search">Search places</button>
    <p v-if="offline" class="place-hint">Offline search looks through saved board pins.</p>
    <p v-else class="place-hint">Search sends the place or address to Photon.</p>
    <ul v-if="showSaved && !query && localPlaces?.length" class="place-results" aria-label="Saved pins">
      <li v-for="match in localPlaces.slice(0, 5)" :key="`${match.name}:${match.lat}:${match.lng}`">
        <button type="button" class="place-result" @click="emit('choose', { ...match, detail: 'Saved pin' })">
          <strong>{{ match.name }}</strong><small>Saved pin</small>
        </button>
      </li>
    </ul>
    <p v-if="busy" role="status">Searching…</p>
    <p v-else-if="error" role="alert">{{ error }}</p>
    <p v-else-if="results && !results.length" role="status">No matches. Try adding a city or country.</p>
    <ul v-if="results?.length" class="place-results" aria-label="Place search results">
      <li v-for="(match, index) in results" :key="index">
        <button type="button" class="place-result" :aria-pressed="selected === index"
          @click="selected = index; $emit('choose', match)">
          <strong>{{ match.name }}</strong>
          <small v-if="match.detail">{{ match.detail }}</small>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { searchPlaces, type PlaceMatch } from "@/utils/placeSearch";

const props = defineProps<{ offline?: boolean; showSaved?: boolean; autoFocus?: boolean; localPlaces?: Array<Pick<PlaceMatch, "name" | "lat" | "lng">> }>();
const emit = defineEmits<{ choose: [place: PlaceMatch]; clear: [] }>();
const query = ref("");
const searchInput = ref<HTMLInputElement>();
onMounted(() => { if (props.autoFocus) searchInput.value?.focus(); });
const results = ref<PlaceMatch[]>();
const selected = ref(-1);
const busy = ref(false);
const error = ref("");
let current: AbortController | undefined;
const cache = new Map<string, PlaceMatch[]>();

function resetResults() {
  current?.abort();
  emit("clear");
  current = undefined;
  results.value = undefined;
  selected.value = -1;
  busy.value = false;
  error.value = "";
}

async function search() {
  if (query.value.length < 2 || busy.value) return;
  const term = query.value;
  emit("clear");
  selected.value = -1;
  error.value = "";
  const local = (props.localPlaces ?? []).filter((place) => place.name.toLowerCase().includes(term.toLowerCase()))
    .slice(0, 6).map((place) => ({ ...place, detail: "Saved pin" }));
  if (props.offline) {
    results.value = local;
    return;
  }
  const combined = (matches: PlaceMatch[]) => props.showSaved ? [
    ...local,
    ...matches.filter((match) => !local.some((pin) => pin.name === match.name && pin.lat === match.lat && pin.lng === match.lng)),
  ].slice(0, 8) : matches;
  const cached = cache.get(term);
  if (cached) {
    results.value = combined(cached);
    return;
  }
  const request = new AbortController();
  current = request;
  busy.value = true;
  results.value = props.showSaved && local.length ? local : undefined;
  const timeout = setTimeout(() => request.abort(), 9000);
  try {
    const matches = await searchPlaces(term, request.signal);
    if (current !== request) return;
    if (cache.size >= 24) cache.delete(cache.keys().next().value!);
    cache.set(term, matches);
    results.value = combined(matches);
  } catch {
    if (current === request) error.value = "Place search is unavailable. Try again in a moment.";
  } finally {
    clearTimeout(timeout);
    if (current === request) {
      current = undefined;
      busy.value = false;
    }
  }
}

watch(() => props.offline, resetResults);
onBeforeUnmount(() => current?.abort());
</script>

<style scoped>
.place-search { display: grid; gap: 0.4rem; font-size: 0.875rem; }
.place-field { display: grid; gap: 0.25rem; }
.place-field input, .place-control, .place-result { border: 1px solid var(--desktop-edge); border-radius: 0.4rem; background: var(--elevation-2); color: var(--text); padding: 0.35rem 0.6rem; }
.place-field input { width: 100%; }
.place-control { justify-self: start; min-height: 2rem; }
.place-control:disabled { background: var(--elevation-1); color: var(--text-dim-3); cursor: not-allowed; }
.place-hint, .place-result small { color: var(--text-dim-1); }
.place-hint { font-size: 0.75rem; }
.place-results { max-height: 13rem; overflow: auto; display: grid; gap: 0.3rem; padding: 0.2rem; }
.place-result { display: grid; text-align: start; width: 100%; overflow-wrap: anywhere; }
.place-result:hover, .place-result[aria-pressed="true"], .place-control:hover:not(:disabled) { background: var(--elevation-3); }
.place-result[aria-pressed="true"] { border-color: var(--accent); }
.place-search :is(input, button):focus-visible { outline: 2px solid var(--text); outline-offset: 1px; }
</style>
