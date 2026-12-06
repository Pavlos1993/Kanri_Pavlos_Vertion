<template>
  <div class="kanri-agent-markdown min-w-0 break-words" v-html="html" @click="openLink" />
  <p v-if="linkError" class="text-dim-1 text-xs" role="alert">{{ linkError }}</p>
</template>

<script lang="ts">
import MarkdownIt from "markdown-it";

const markdown = new MarkdownIt({ html: false, breaks: true, linkify: false });

markdown.validateLink = (href) => {
  try {
    const url = new URL(href);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
};

// Display the image description without loading remote content.
markdown.renderer.rules.image = (tokens, index) =>
  markdown.utils.escapeHtml(tokens[index].content);
</script>

<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core";
const props = defineProps<{ text: string }>();
const html = computed(() => markdown.render(props.text));
const linkError = ref("");

async function openLink(event: MouseEvent) {
  const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
  if (!link) return;
  event.preventDefault();
  linkError.value = "";
  try {
    await invoke("open_card_link", { url: link.href });
  } catch {
    linkError.value = "Could not open this link.";
  }
}
</script>

<style>
.kanri-agent-markdown > * + * { margin-top: 0.55rem; }
.kanri-agent-markdown :is(h1, h2, h3, h4, h5, h6) { font-weight: 650; }
.kanri-agent-markdown h1 { font-size: 1.18em; }
.kanri-agent-markdown h2 { font-size: 1.1em; }
.kanri-agent-markdown ul { list-style: disc; }
.kanri-agent-markdown ol { list-style: decimal; }
.kanri-agent-markdown :is(ul, ol) { padding-inline-start: 1.45rem; }
.kanri-agent-markdown blockquote { border-inline-start: 2px solid var(--text-dim-2); padding-inline-start: 0.75rem; }
.kanri-agent-markdown a { text-decoration: underline; text-underline-offset: 0.15em; }
.kanri-agent-markdown code { font-family: var(--kanri-code-font); }
.kanri-agent-markdown :not(pre) > code { background: var(--elevation-3); padding: 0.05rem 0.25rem; border-radius: 0.25rem; }
.kanri-agent-markdown pre { overflow: auto; padding: 0.65rem; border-radius: 0.5rem; background: var(--kanri-code-surface); color: var(--kanri-code-ink); }
.kanri-agent-markdown table { display: block; max-width: 100%; overflow: auto; border-collapse: collapse; }
.kanri-agent-markdown :is(th, td) { border: 1px solid var(--desktop-edge); padding: 0.3rem 0.5rem; }
</style>
