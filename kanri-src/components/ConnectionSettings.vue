<template>
  <section class="max-w-3xl space-y-4 pt-6" aria-labelledby="connections-title">
    <h2 id="connections-title" class="text-2xl font-bold">Connections</h2>
    <div class="kanri-desktop-panel bg-elevation-1 space-y-2 p-4">
      <h3 class="font-semibold">Kanri MCP connector</h3>
      <p class="text-dim-1 text-sm">Connect an external MCP client to read Kanri boards, check assignments, and queue card jobs. The connector uses local stdio.</p>
      <p class="text-dim-1 text-sm" role="status">{{ status }}</p>
      <template v-if="config">
        <label for="kanri-mcp-config" class="block text-sm">MCP client configuration</label>
        <textarea id="kanri-mcp-config" readonly rows="6" class="bg-elevation-2 w-full rounded p-2 font-mono text-xs" :value="config" />
        <button type="button" class="bg-elevation-2 bg-elevation-3-hover rounded px-2 py-1 text-sm" @click="copyConfig">Copy configuration</button>
        <span class="ml-2 text-sm" role="status">{{ copyStatus }}</span>
      </template>
    </div>
    <div class="kanri-desktop-panel bg-elevation-1 space-y-2 p-4">
      <h3 class="font-semibold">Agent provider</h3>
      <p class="text-dim-1 text-sm">This provider handles Plan with AI and card mentions. API keys are stored in the Linux keyring. Direct requests can incur provider charges.</p>
      <ThemedPicker :model-value="provider.kind" :options="providers" label="Agent provider" :disabled="busy" @update:model-value="selectProvider" />
      <template v-if="provider.kind !== 'codex'">
        <label class="block text-sm">Model ID
          <input v-model.trim="provider.model" autocomplete="off" maxlength="100" class="bg-elevation-2 mt-1 block w-full max-w-sm rounded p-2" />
        </label>
        <label class="block text-sm">API key
          <input v-model.trim="key" type="password" maxlength="512" autocomplete="off" class="bg-elevation-2 mt-1 block w-full max-w-sm rounded p-2" />
        </label>
        <p v-if="hasKey" class="text-dim-1 text-xs">A key is saved for this provider.</p>
        <button type="button" class="bg-elevation-2 rounded px-2 py-1 text-sm" :disabled="busy || !provider.model || !hasKey" @click="test">Test connection</button>
        <button v-if="hasKey" type="button" class="bg-elevation-2 rounded px-2 py-1 text-sm" :disabled="busy" @click="remove">Remove key</button>
      </template>
      <button type="button" class="bg-accent text-buttons rounded px-2 py-1 text-sm" :disabled="busy || (provider.kind !== 'codex' && (!provider.model || (!key && !hasKey)))" @click="save">Save provider</button>
      <p class="text-dim-1 text-sm" role="status">{{ providerStatus }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
import { savedAgentProvider, saveAgentProvider, type AgentProvider } from "@/utils/agentProvider";

const config = ref("");
const status = ref("Checking the local connector…");
const copyStatus = ref("");
const provider = ref<AgentProvider>({ kind: "codex", model: "" });
const key = ref("");
const hasKey = ref(false);
const busy = ref(false);
const providerStatus = ref("");
const providers = [
  { value: "codex", label: "Local Codex" }, { value: "openai", label: "OpenAI API" }, { value: "claude", label: "Claude API" },
];

async function checkKey() {
  hasKey.value = false;
  if (provider.value.kind === "codex") return;
  await perform(async () => { hasKey.value = await keyCommand(); });
}

function keyCommand(value: string | null = null, remove = false) {
  return invoke<boolean>("provider_key", { kind: provider.value.kind, key: value, remove });
}

async function perform(action: () => Promise<void>) {
  busy.value = true;
  providerStatus.value = "";
  try { await action(); }
  catch (error) { providerStatus.value = typeof error === "string" ? error : "Could not update the provider."; }
  finally { busy.value = false; }
}

function selectProvider(kind: string) {
  if (!["codex", "openai", "claude"].includes(kind)) return;
  provider.value = { kind: kind as AgentProvider["kind"], model: "" };
  key.value = "";
  providerStatus.value = "";
  void checkKey();
}

function save() {
  void perform(async () => {
    if (provider.value.kind !== "codex" && key.value) {
      hasKey.value = await keyCommand(key.value);
      key.value = "";
    }
    await saveAgentProvider(provider.value);
    providerStatus.value = "Provider saved.";
  });
}

function test() {
  void perform(async () => {
    await invoke("test_provider", { provider: provider.value });
    providerStatus.value = "Connection successful.";
  });
}

function remove() {
  void perform(async () => {
    hasKey.value = await keyCommand(null, true);
    providerStatus.value = "API key removed.";
  });
}

onMounted(async () => {
  try { provider.value = await savedAgentProvider(); await checkKey(); } catch { providerStatus.value = "Could not load the saved provider."; }
  try {
    const [path, installed] = await invoke<[string, boolean]>("mcp_connector_info");
    status.value = installed ? "Connector installed. Add this entry to your MCP client and reconnect it." : "Connector not found at the expected location.";
    if (installed) config.value = JSON.stringify({ mcpServers: { kanri: { command: "node", args: [path] } } }, null, 2);
  } catch {
    status.value = "Could not check the local connector.";
  }
});

async function copyConfig() {
  try {
    await navigator.clipboard.writeText(config.value);
    copyStatus.value = "Copied.";
  } catch {
    copyStatus.value = "Select the configuration text to copy it.";
  }
}
</script>
