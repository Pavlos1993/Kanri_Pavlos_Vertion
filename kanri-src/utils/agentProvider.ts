import { useTauriStore } from "@/stores/tauriStore";

export type AgentProvider = { kind: "codex" | "openai" | "claude"; model: string };

export async function savedAgentProvider(): Promise<AgentProvider> {
  const saved = await useTauriStore().store.get<AgentProvider>("agentProvider");
  if (saved && ["openai", "claude"].includes(saved.kind)) return saved;
  return { kind: "codex", model: "" };
}

export async function saveAgentProvider(provider: AgentProvider) {
  const store = useTauriStore().store;
  await store.set("agentProvider", provider);
  await store.save();
}
