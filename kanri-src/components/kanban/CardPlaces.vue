<template>
  <KanbanCardEditorPanel title="Places on map" :icon="PhMapPin" :count="places.length" :open="expanded" @toggle="expanded = $event">
    <div class="grid gap-2 text-sm">
      <ul v-if="places.length" class="grid gap-3">
        <li v-for="place in places" :key="place.id" class="flex flex-wrap items-center justify-between gap-2">
          <strong>{{ place.name }}</strong>
          <button type="button" class="card-place-button" @click="$emit('show', place.id)">Show on map</button>
          <KanbanPlaceWeather class="basis-full" :active="expanded" :lat="place.lat" :lng="place.lng"
            :date="date" :dates="placeVisitDates(place, routes)" />
        </li>
      </ul>
      <button v-if="!adding" type="button" class="card-place-button justify-self-start" @click="adding = true">Add a place</button>
      <template v-else>
        <KanbanPlaceSearch @choose="chosen = $event" @clear="chosen = undefined" />
        <p v-if="chosen" role="status">Selected {{ chosen.name }}</p>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="card-place-button" :disabled="!chosen" @click="pin">Pin to this card</button>
          <button type="button" class="card-place-button" @click="cancel">Cancel</button>
        </div>
        <p v-if="!mapEnabled" class="text-dim-1">Pinning a place also enables this board’s Map view.</p>
      </template>
    </div>
  </KanbanCardEditorPanel>
</template>

<script setup lang="ts">
import { PhMapPin } from "@phosphor-icons/vue";
import { placeVisitDates } from "@/utils/placeWeather";
import type { BoardPlace, BoardRoute } from "@/types/kanban-types";
import type { PlaceMatch } from "@/utils/placeSearch";

defineProps<{ places: BoardPlace[]; mapEnabled: boolean; routes: BoardRoute[]; date?: string }>();
const emit = defineEmits<{ add: [place: PlaceMatch]; show: [placeId: string] }>();
const expanded = ref(true);
const adding = ref(false);
const chosen = ref<PlaceMatch>();

function cancel() {
  chosen.value = undefined;
  adding.value = false;
}

function pin() {
  if (!chosen.value) return;
  emit("add", chosen.value);
  cancel();
}
</script>

<style scoped>
.card-place-button { min-height: 2rem; background: var(--elevation-2); color: var(--text); border-radius: 0.4rem; padding: 0.3rem 0.65rem; }
.card-place-button:hover:not(:disabled) { background: var(--elevation-3); }
.card-place-button:disabled { color: var(--text-dim-3); cursor: not-allowed; }
</style>
