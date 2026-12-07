<template>
  <div v-if="timing" class="timing-summary" aria-label="Route timing summary">
    <strong v-if="timing.finish !== undefined">Estimated finish {{ formatRouteTime(timing.finish, timing.start) }}</strong>
    <p v-else class="timing-note">Calculate travel time to see the finish estimate.</p>
    <p v-if="timing.finishDelay" class="timing-warning" role="status">
      {{ formatRouteDuration(timing.finishDelay * 60) }} past the finish-by time.
    </p>
  </div>
</template>
<script setup lang="ts">
import { formatRouteDuration } from "@/utils/boardRoutes";
import { calculateRouteTiming, formatRouteTime } from "@/utils/routeTiming";
defineProps<{ timing?: ReturnType<typeof calculateRouteTiming> }>();
</script>
<style scoped>
/* Hallmark v2.0.0 | shape: app screen | theme: Kanri | signature: estimated itinerary finish */
/* Critique: Keep the estimate and time conflict next to one another. */
.timing-summary { display: grid; gap: .25rem; font-variant-numeric: tabular-nums; }
.timing-note { color: var(--text-dim-1); }
.timing-warning { color: var(--kanri-warning, var(--text)); font-weight: 600; }
</style>
