<template>
  <section class="weather" aria-label="Weather forecast">
    <div class="weather-header">
      <div>
        <p class="weather-heading"><PhCloudSun aria-hidden="true" /> Weather forecast</p>
        <p v-if="day && (!dates || dates.length <= 1)" class="weather-date">{{ formattedDate(day) }}</p>
      </div>
      <button v-if="enabled && withinRange" type="button" class="weather-refresh" :disabled="loading"
        :aria-label="error ? 'Retry forecast' : 'Check for forecast updates'"
        :title="error ? 'Retry forecast' : 'Check for updates'" @click="refresh++">
        <PhArrowsClockwise aria-hidden="true" />
      </button>
    </div>
    <div v-if="dates && dates.length > 1" class="weather-dates" role="group" aria-label="Visit date">
      <button v-for="option in dates" :key="option" type="button" class="weather-button"
        :aria-pressed="option === day" @click="chosenDate = option">{{ formattedDate(option) }}</button>
    </div>
    <p v-if="!day || loading" class="weather-status" role="status">Loading weather…</p>
    <p v-else-if="day < today" class="weather-status">This visit date has passed.</p>
    <p v-else-if="!withinRange" class="weather-status">Forecasts are available up to nine days ahead.</p>
    <div v-else-if="!enabled" class="weather-consent">
      <p>Enable forecasts after reviewing the <button type="button" class="weather-link" @click="openExternal(terms)">MET Norway terms</button>. Fetching weather shares the pin coordinates with MET Norway.</p>
      <button type="button" class="weather-button" @click="enable">Accept and enable forecasts</button>
    </div>
    <template v-else-if="forecast">
      <div class="weather-reading">
        <component :is="weatherIcon" class="weather-icon" weight="duotone" aria-hidden="true" />
        <div>
          <p class="weather-temperature">{{ forecast.low }}–{{ forecast.high }} <span>°C</span></p>
          <p v-if="forecast.conditions" class="weather-conditions">{{ forecast.conditions }} around midday</p>
        </div>
      </div>
      <p class="weather-wind"><PhWind aria-hidden="true" /> Wind up to {{ forecast.wind }} km/h</p>
      <small class="weather-meta">Updated {{ new Date(forecast.updated).toLocaleString() }} · Device time zone
        <span>Data from MET Norway · <button type="button" class="weather-link" @click="openExternal(license)">CC BY 4.0</button></span>
      </small>
    </template>
    <p v-else class="weather-status" role="status">{{ error || "Forecast unavailable for this date." }}</p>
  </section>
</template>

<script setup lang="ts">
import { PhArrowsClockwise, PhCloud, PhCloudRain, PhCloudSun, PhLightning, PhSnowflake, PhSun, PhWind } from "@phosphor-icons/vue";
import { invoke } from "@tauri-apps/api/core";
import { localDateKey } from "@/utils/cardFeatures";
import { forecastForDate, loadPlaceForecast } from "@/utils/placeWeather";

const props = withDefaults(defineProps<{ lat: number; lng: number; date?: string; dates?: string[]; active?: boolean }>(), { active: true });
const terms = "https://api.met.no/doc/TermsOfService";
const license = "https://creativecommons.org/licenses/by/4.0/";
const consentKey = "kanri-met-weather-terms-2026-11-05";
const enabled = useState("met-weather-enabled", () => import.meta.client && localStorage.getItem(consentKey) === "accepted");
const chosenDate = ref("");
const refresh = ref(0);
const loading = ref(false);
const error = ref("");
const forecast = shallowRef<ReturnType<typeof forecastForDate>>();
const today = ref("");
const lastDay = ref("");
const day = computed(() => (props.dates?.includes(chosenDate.value) && chosenDate.value) ||
  props.dates?.find((date) => date >= today.value) || props.dates?.at(-1) || props.date || today.value);
const withinRange = computed(() => Boolean(today.value) && day.value >= today.value && day.value <= lastDay.value);

const weatherIcon = computed(() => {
  const conditions = forecast.value?.conditions?.toLowerCase() ?? "";
  if (conditions.includes("thunder")) return PhLightning;
  if (conditions.includes("snow") || conditions.includes("sleet")) return PhSnowflake;
  if (conditions.includes("rain")) return PhCloudRain;
  if (conditions.includes("clear")) return PhSun;
  if (conditions === "fair" || conditions.includes("partly")) return PhCloudSun;
  return PhCloud;
});

function updateWindow() {
  const now = new Date();
  today.value = localDateKey(now);
  now.setDate(now.getDate() + 9);
  lastDay.value = localDateKey(now);
}
onMounted(updateWindow);
watch([() => props.active, refresh], updateWindow);

function enable() {
  localStorage.setItem(consentKey, "accepted");
  enabled.value = true;
}

async function openExternal(url: string) {
  try {
    await invoke("open_card_link", { url });
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function formattedDate(date: string) {
  return date ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  }) : "";
}

watch([() => props.active, enabled, day, withinRange, () => props.lat, () => props.lng, refresh],
  async ([open, accepted, date, available, lat, lng], _, onCleanup) => {
    let active = true;
    onCleanup(() => { active = false; });
    forecast.value = undefined;
    error.value = "";
    loading.value = open && accepted && available;
    if (!loading.value) return;
    try {
      const data = await loadPlaceForecast(lat, lng);
      if (active) forecast.value = forecastForDate(data, date);
    } catch (reason) {
      if (active) error.value = typeof reason === "string" ? reason :
        reason instanceof Error && reason.message === "Please try again in a minute." ? reason.message :
          "Could not load the forecast. Try again when online.";
    } finally {
      if (active) loading.value = false;
    }
  });
</script>

<style scoped>
.weather { display: grid; gap: 0.6rem; width: 100%; min-width: 0; padding: 0.75rem; border: 1px solid var(--desktop-edge); border-radius: 0.65rem; background: linear-gradient(140deg, var(--elevation-2), var(--elevation-1)); font-size: 0.82rem; }
.weather-header, .weather-reading, .weather-wind, .weather-heading { display: flex; align-items: center; gap: 0.4rem; }
.weather-header { justify-content: space-between; }
.weather-heading { font-weight: 650; }
.weather-heading svg, .weather-wind svg { flex: none; width: 1.1rem; height: 1.1rem; }
.weather-date, .weather-meta, .weather-status { color: var(--text-dim-1); }
.weather-date { margin-top: 0.12rem; }
.weather-reading { gap: 0.65rem; }
.weather-icon { flex: none; width: 2.5rem; height: 2.5rem; }
.weather-temperature { font-size: 1.65rem; font-weight: 650; line-height: 1.1; font-variant-numeric: tabular-nums; }
.weather-temperature span { font-size: 1rem; }
.weather-conditions::first-letter { text-transform: uppercase; }
.weather-meta { display: grid; padding-top: 0.45rem; border-top: 1px solid var(--desktop-edge); }
.weather-dates { display: flex; flex-wrap: wrap; gap: 0.3rem; }
.weather-consent { display: grid; gap: 0.4rem; }
.weather-button, .weather-refresh { width: fit-content; color: var(--text); border: 1px solid var(--desktop-edge); border-radius: 0.4rem; padding: 0.3rem 0.45rem; background: var(--elevation-2); }
.weather-refresh { display: grid; place-items: center; width: 1.8rem; height: 1.8rem; flex: none; }
.weather-refresh:disabled { opacity: 0.5; }
.weather-button[aria-pressed="true"], .weather-button:hover, .weather-refresh:hover:not(:disabled) { background: var(--elevation-3); }
.weather-button[aria-pressed="true"] { border-color: var(--accent); }
.weather-link { text-decoration: underline; }
.weather button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
</style>
