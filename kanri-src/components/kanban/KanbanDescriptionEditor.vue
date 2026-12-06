<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev> -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2025 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <div v-if="editor" class="kanri-description">
    <div class="kanri-description-toolbar" role="group" aria-label="Description formatting">
      <button
        v-for="format in formats"
        :key="format.label"
        type="button"
        :aria-label="format.label"
        :title="format.label"
        :aria-pressed="format.active(editor)"
        @mousedown.prevent
        @click="format.apply(editor.chain().focus()).run()"
      >
        <component :is="format.icon" class="size-4" aria-hidden="true" />
      </button>
      <span class="kanri-description-divider" aria-hidden="true" />
      <button type="button" aria-label="Insert image" title="Insert image" :disabled="inserting" @mousedown.prevent @click="imageInput?.click()">
        <PhImage class="size-4" aria-hidden="true" />
      </button>
      <button type="button" aria-label="Attach file in description" title="Attach file in description" :disabled="inserting" @mousedown.prevent @click="attachFile">
        <PhPaperclip class="size-4" aria-hidden="true" />
      </button>
      <input ref="imageInput" type="file" :accept="descriptionImageTypes.join(',')" hidden @change="pickImage" />
    </div>
    <EditorContent :editor="editor" />
    <p v-if="mediaError" class="px-3 pb-2 text-sm" role="alert">{{ mediaError }}</p>
  </div>
</template>

<script setup lang="ts">
import Typography from "@tiptap/extension-typography";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import type { ChainedCommands } from "@tiptap/core";
import { EditorContent, useEditor, type Editor } from "@tiptap/vue-3";
import {
  PhCode, PhFileCode, PhImage, PhListBullets, PhListNumbers, PhPaperclip,
  PhQuotes, PhTextAlignCenter, PhTextAlignJustify, PhTextAlignLeft,
  PhTextAlignRight, PhTextB, PhTextH, PhTextItalic, PhTextStrikethrough,
} from "@phosphor-icons/vue";
import type { CardAttachment } from "@/types/kanban-types";
import { openCardAttachment, pickCardFile } from "@/utils/cardAttachments";
import { descriptionAttachment, DescriptionImage, descriptionImageTypes } from "@/utils/descriptionMedia";
import emitter from "@/utils/emitter";

const props = defineProps<{
  modelValue: string;
  attachments?: CardAttachment[];
  active?: boolean;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: string];
  editorBlurred: [];
  saveDescription: [];
  attach: [attachment: CardAttachment];
}>();

const imageInput = ref<HTMLInputElement | null>(null);
const inserting = ref(false);
const mediaError = ref("");

const formats = [
  { label: "Heading", icon: PhTextH, active: (e: Editor) => e.isActive("heading", { level: 2 }), apply: (c: ChainedCommands) => c.toggleHeading({ level: 2 }) },
  { label: "Bold", icon: PhTextB, active: (e: Editor) => e.isActive("bold"), apply: (c: ChainedCommands) => c.toggleBold() },
  { label: "Italic", icon: PhTextItalic, active: (e: Editor) => e.isActive("italic"), apply: (c: ChainedCommands) => c.toggleItalic() },
  { label: "Strikethrough", icon: PhTextStrikethrough, active: (e: Editor) => e.isActive("strike"), apply: (c: ChainedCommands) => c.toggleStrike() },
  { label: "Bulleted list", icon: PhListBullets, active: (e: Editor) => e.isActive("bulletList"), apply: (c: ChainedCommands) => c.toggleBulletList() },
  { label: "Numbered list", icon: PhListNumbers, active: (e: Editor) => e.isActive("orderedList"), apply: (c: ChainedCommands) => c.toggleOrderedList() },
  { label: "Quote", icon: PhQuotes, active: (e: Editor) => e.isActive("blockquote"), apply: (c: ChainedCommands) => c.toggleBlockquote() },
  { label: "Inline code", icon: PhCode, active: (e: Editor) => e.isActive("code"), apply: (c: ChainedCommands) => c.toggleCode() },
  { label: "Code block", icon: PhFileCode, active: (e: Editor) => e.isActive("codeBlock"), apply: (c: ChainedCommands) => c.toggleCodeBlock() },
  ...[
    { value: "left", icon: PhTextAlignLeft },
    { value: "center", icon: PhTextAlignCenter },
    { value: "right", icon: PhTextAlignRight },
    { value: "justify", icon: PhTextAlignJustify },
  ].map(({ value, icon }) => ({
    label: value === "justify" ? "Justify" : `Align ${value}`,
    icon,
    active: (e: Editor) => e.isActive({ textAlign: value }),
    apply: (c: ChainedCommands) => c.setTextAlign(value),
  })),
];

const editor = useEditor({
  content: props.modelValue,
  extensions: [
    StarterKit,
    Typography,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    DescriptionImage,
    descriptionAttachment(openFile),
  ],
  editorProps: {
    attributes: { role: "textbox", "aria-multiline": "true", "aria-label": "Card description" },
    handlePaste: (_view, event) => {
      const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith("image/"));
      if (!file) return false;
      void insertImage(file);
      return true;
    },
  },
  onBlur: () => emit("editorBlurred"),
  onFocus: () => emitter.emit("modalPreventClickOutsideClose"),
  onUpdate: ({ editor }) => emit("update:modelValue", editor.isEmpty ? "" : editor.getHTML()),
});

watch(() => props.modelValue, (value) => {
  const current = editor.value;
  if (current && (current.isEmpty ? "" : current.getHTML()) !== value) {
    current.commands.setContent(value, false);
  }
});

async function insertImage(file: File) {
  if (inserting.value) return;
  mediaError.value = "";
  if (!descriptionImageTypes.includes(file.type) || file.size === 0 || file.size > 2 * 1024 * 1024) {
    mediaError.value = "Choose a PNG, JPEG, GIF, or WebP image up to 2 MB.";
    return;
  }
  const current = editor.value;
  if (!current) return;
  inserting.value = true;
  try {
    const src = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read the image."));
      reader.readAsDataURL(file);
    });
    const preview = new Image();
    preview.src = src;
    await preview.decode();
    if (current.isDestroyed || !props.active) return;
    if (current.getHTML().length + src.length > 12 * 1024 * 1024) {
      mediaError.value = "This description has reached its inline image limit. Attach the image as a file instead.";
      return;
    }
    const inserted = current.chain().focus().insertContent({
      type: "descriptionImage",
      attrs: { src, alt: file.name || "Pasted image" },
    }).run();
    if (inserted) emit("saveDescription");
  } catch {
    mediaError.value = "Could not read this image.";
  } finally {
    inserting.value = false;
  }
}

function pickImage(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (file) void insertImage(file);
}

async function attachFile() {
  const current = editor.value;
  if (inserting.value || !current) return;
  inserting.value = true;
  mediaError.value = "";
  try {
    const attachment = await pickCardFile();
    if (!attachment || current.isDestroyed || !props.active) return;
    const inserted = current.chain().focus().insertContent({
      type: "descriptionAttachment",
      attrs: { attachmentId: attachment.id, name: attachment.name },
    }).run();
    if (inserted) emit("saveDescription");
    emit("attach", attachment);
  } catch (error) {
    mediaError.value = String(error);
  } finally {
    inserting.value = false;
  }
}

async function openFile(id: string) {
  mediaError.value = "";
  const attachment = props.attachments?.find((item) => item.id === id);
  if (!attachment) {
    mediaError.value = "This file is no longer attached to this card.";
    return;
  }
  try {
    await openCardAttachment(attachment);
  } catch (error) {
    mediaError.value = String(error);
  }
}
</script>

<style>
.kanri-description {
  margin-top: 0.25rem;
  border: 1px solid var(--desktop-edge);
  border-radius: 0.65rem;
  background: var(--elevation-2);
}

.kanri-description-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.2rem;
  padding: 0.3rem;
  border-bottom: 1px solid var(--desktop-edge);
}

.kanri-description-toolbar button {
  display: grid;
  width: 1.65rem;
  height: 1.65rem;
  place-items: center;
  border-radius: 0.35rem;
}

.kanri-description-toolbar button:hover {
  background: var(--elevation-3);
}

.kanri-description-toolbar button[aria-pressed="true"] {
  background: var(--kanri-selection);
  color: var(--kanri-selection-ink);
}

.kanri-description-toolbar button:disabled {
  opacity: 0.45;
}

.kanri-description-divider {
  height: 1.1rem;
  border-left: 1px solid var(--desktop-edge);
  margin-inline: 0.15rem;
}

.kanri-description .tiptap {
  min-height: 5rem;
  padding: 0.65rem 0.75rem;
  border-radius: 0.55rem;
  overflow-wrap: anywhere;
}

.kanri-description .tiptap:focus {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.tiptap :is(h1, h2, h3, h4, h5, h6) {
  font-weight: 650;
  line-height: 1.25;
}

.tiptap h1 { font-size: 1.4em; }
.tiptap h2 { font-size: 1.2em; }
.tiptap ul { list-style: disc; }
.tiptap ol { list-style: decimal; }
.tiptap :is(ul, ol) { padding-inline-start: 1.5rem; }

.tiptap code {
  background: var(--kanri-inline-code);
}

.tiptap pre {
  background: var(--kanri-code-surface);
  color: var(--kanri-code-ink);
  font-family: var(--kanri-code-font);
  padding: 0.75rem 1rem;
  margin: 0.75rem 0;
  border-radius: 0.5rem;
  overflow: auto;
}

.tiptap pre code { background: none; }
.tiptap hr { margin: 0.75rem 0; }

.tiptap blockquote {
  padding-inline-start: 0.8rem;
  border-inline-start: 2px solid var(--text-dim-2);
}

.kanri-description-image {
  display: block;
  max-width: 100%;
  max-height: 22rem;
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 0.45rem;
  margin-block: 0.35rem;
}

.kanri-description-file {
  display: inline;
  max-width: 100%;
  padding: 0.15rem 0.45rem;
  border: 1px solid var(--desktop-edge);
  border-radius: 0.35rem;
  background: var(--elevation-3);
  text-decoration: underline;
}
</style>
