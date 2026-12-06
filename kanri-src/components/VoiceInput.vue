<template>
  <div class="voice-input">
    <div class="voice-actions">
      <button type="button" class="voice-button" :disabled="disabled || phase === 'starting' || phase === 'transcribing'"
        :aria-pressed="phase === 'recording'" @click="toggleRecording">
        <PhMicrophone v-if="phase !== 'recording'" class="size-4" aria-hidden="true" />
        <PhStop v-else class="size-4" aria-hidden="true" />
        {{ phase === "recording" ? "Stop recording" : "Dictate" }}
      </button>
      <button v-if="phase === 'recording'" type="button" class="voice-button" @click="finish(true)">Cancel recording</button>
    </div>
    <p v-if="phase === 'recording'" role="status">Listening. Speak for up to {{ Math.round(recordingLimit / 60_000) }} minutes.</p>
    <p v-if="phase === 'transcribing'" role="status">Transcribing on this device…</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
import { PhMicrophone, PhStop } from "@phosphor-icons/vue";

defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{ transcript: [text: string]; busy: [active: boolean] }>();
const phase = ref<"idle" | "starting" | "recording" | "transcribing">("idle");
const error = ref("");
const recordingLimit = ref(120_000);
watch(phase, (value) => emit("busy", value !== "idle"), { flush: "sync" });
let timer: ReturnType<typeof setTimeout> | undefined;
let mounted = true;

async function toggleRecording() {
  if (phase.value === "recording") {
    await finish(false);
    return;
  }
  if (phase.value !== "idle") return;
  error.value = "";
  phase.value = "starting";
  try {
    recordingLimit.value = await invoke<number>("start_voice_input") || 120_000;
    if (!mounted) {
      await invoke("finish_voice_input", { discard: true });
      return;
    }
    phase.value = "recording";
    timer = setTimeout(() => { void finish(false); }, recordingLimit.value);
  } catch (reason) {
    if (mounted) {
      error.value = typeof reason === "string" ? reason : "Could not start dictation.";
      phase.value = "idle";
    }
  }
}

async function finish(discard: boolean) {
  if (phase.value !== "recording") return;
  clearTimeout(timer);
  phase.value = "transcribing";
  try {
    const text = await invoke<string>("finish_voice_input", { discard });
    if (mounted && !discard && text) emit("transcript", text);
  } catch (reason) {
    if (mounted) error.value = typeof reason === "string" ? reason : "Dictation could not finish.";
  } finally {
    phase.value = "idle";
  }
}

onBeforeUnmount(() => {
  mounted = false;
  clearTimeout(timer);
  if (phase.value === "recording") void invoke("finish_voice_input", { discard: true }).catch(() => {});
});
</script>

<style scoped>
.voice-input { display: grid; gap: 0.35rem; font-size: 0.875rem; }
.voice-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
.voice-button { display: inline-flex; align-items: center; gap: 0.35rem; min-height: 2rem; background: var(--elevation-2); color: var(--text); border-radius: 0.4rem; padding: 0.25rem 0.55rem; }
.voice-button:hover:not(:disabled) { background: var(--elevation-3); }
.voice-button[aria-pressed="true"] { box-shadow: inset 0 0 0 1px var(--accent); }
.voice-button:disabled { color: var(--text-dim-3); cursor: not-allowed; }
.voice-button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
</style>
