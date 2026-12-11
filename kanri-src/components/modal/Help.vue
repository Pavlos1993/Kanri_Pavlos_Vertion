<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>, gitoak -->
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
  <Modal :active="active" manage-focus labelled-by="brewlane-help-title" @closeModal="$emit('closeModal')">
    <template #content>
      <section class="help-guide">
        <header class="help-header">
          <div>
            <h1 id="brewlane-help-title">{{ $t("modals.help.title") }}</h1>
            <p>Brewlane is a fork of <a href="https://github.com/trobonox/kanri" target="_blank" rel="noopener noreferrer">Kanri</a>, created by Trobonox with contributions from the Kanri community.</p>
          </div>
          <button type="button" class="help-close" :aria-label="$t('general.closeAction')" @click="$emit('closeModal')">
            <XMarkIcon class="size-5" aria-hidden="true" />
          </button>
        </header>

        <nav class="help-navigation" :aria-label="$t('modals.help.title')">
          <button
            v-for="topic in topics"
            :key="topic.id"
            type="button"
            :aria-pressed="selectedTopic === topic.id"
            :aria-controls="`help-topic-${topic.id}`"
            @click="selectTopic(topic.id)"
          >{{ topic.label }}</button>
        </nav>

        <div ref="helpBody" class="help-body">
          <section v-show="selectedTopic === 'boards'" id="help-topic-boards" aria-labelledby="help-title-boards">
            <h2 id="help-title-boards">Boards and cards</h2>
            <details class="help-article">
              <summary>Use the board menu</summary>
              <div class="help-copy">
                <p>Open the three-dot menu in the board’s upper-right corner. Find Timeline under <strong>Views and planning</strong>, Bulk move and templates under <strong>Cards and workflows</strong>, and the activity log and undo under <strong>Activity and recovery</strong>. Background, Map, pinning, and export are under <strong>Board settings</strong>.</p>
                <p>On a short window, scroll inside the menu to see the rest. Use the arrow keys to move, Enter to select, and Escape to close.</p>

                <p>To pin a project view, hover its menu row or use the Right Arrow key on the focused row. Select the pin to add or remove that shortcut from the board header.</p>
                <p>Archived cards and lists can be restored from <strong>Board menu → Archive</strong> for 30 days. Choose <strong>Delete permanently</strong> to remove the local copy sooner. If the board is linked, this archive action leaves the Trello copy available in Trello.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Find anything, undo, and recover a board</summary>
              <div class="help-copy">
                <p>Press <strong>Ctrl+K</strong> or click <strong>Find anything</strong> in the sidebar. Search boards, cards, and saved searches. Use the arrow keys to select a result and Enter to open it.</p>
                <p>Use <strong>Ctrl+Z</strong> to undo card moves within a board, completion, archiving, and supported agent batches. Use <strong>Ctrl+Shift+Z</strong> to redo. These actions also appear in the board menu. Local undo history lasts while the board is open and can reset after an intervening edit or sync.</p>
                <p>Open <strong>Board recovery</strong> from the board menu. Select a saved version, expand a list to inspect its cards, then choose <strong>Restore as copy</strong>. For versions across all boards, including deleted boards, open <strong>Settings → Board recovery</strong> or find Board recovery with Ctrl+K.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Boards, lists, and workflows</summary>
              <div class="help-copy">
                <p>Use the board menu for Workflow rules, Bulk move, Timeline, List celebrations, Activity log, and Edit Tags. The Workflow rules screen has separate triggers for checklist completion, marking a card complete, and entering a list. Add a workflow button there to run a saved move, assignment, deadline, or agent instruction from the top of a card.</p>
                <p>Open Linked cards on a card to add a blocker, link a parent, or create a subcard. The parent shows completed subcards. Use Ready to work or Blocked in the board filter, and look for blocker labels on Timeline.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Project overview, agent queue, and notes</summary>
              <div class="help-copy">
                <p>Open Project overview from the board menu to see deadlines, blockers, and ready cards. Agent work queue shows unfinished cards assigned to the agent. Select Start to review and send a brief. Select a card title to open its replies.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Project notes</summary>
              <div class="help-copy">
                <p>Click the <strong>Project notes</strong> icon in the board header or open it from the board menu. Create separate notes for the project brief, decisions, and reference links. Search the notebook by title or content. Use the formatting toolbar in <strong>Write</strong> and check the result in <strong>Preview</strong>. Notes save automatically and are included with board exports and recovery snapshots.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Search across boards</summary>
              <div class="help-copy">
                <p>Open <strong>Search cards</strong> from Home or the board menu. Search names, descriptions, checklist items, and tags across boards. Filter by status, priority, or assignee and save searches you use often.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Inside a card</summary>
              <div class="help-copy">
                <p>Use the description toolbar for formatting, images, and inline files. Open Attachments to preview images or open a file. Create named checklists and use To card to convert an item. Open Assignees directly below Places on map to manage who is assigned. Open <strong>Reminders and repeat → Follow-up reminder → Set reminder</strong> to pick a separate follow-up time, add a comment, and choose when to be notified. The card shows the reminder status, and due reminders appear in the notification bell on Home and boards while Brewlane is running. The same panel contains <strong>Deadline reminder</strong> and <strong>Repeat</strong>. Use <strong>Time tracking</strong> to run a timer or enter minutes worked. Open <strong>Timeline</strong> from the board menu to see card dates, dependencies, the project deadline, and total time logged. Turn on <strong>Group by column</strong> to organize dated cards by their current column. Open <strong>Status history</strong> on a card to see recorded column changes and time in each column.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Choose a theme</summary>
              <div class="help-copy">
                <p>Open <strong>Settings → Theme</strong> to preview and select Harbor Glass, Amber Dusk, Moss &amp; Stone, or Rose Paper. The theme applies immediately to all boards. Use the system preference switch to follow your device’s light or dark mode, or choose <strong>Custom</strong> to edit or import your own palette.</p>
              </div>
            </details>
          </section>
          <section v-show="selectedTopic === 'planning'" id="help-topic-planning" aria-labelledby="help-title-planning">
            <h2 id="help-title-planning">Calendar and maps</h2>
            <details class="help-article">
              <summary>Schedule a time block</summary>
              <div class="help-copy">
                <p>Open a card and expand <strong>Calendar time block</strong>. Choose start and end dates and times, apply each picker, then click <strong>Save time block</strong>. Switch to Calendar to see it alongside deadlines and imported events. Time blocks are included in the board’s iCal export.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Map view</summary>
              <div class="help-copy">
                <p>Select Add a Map view when creating a board, or choose Board menu → Enable Map view. In Map, select Add place, search a place or address, choose a result, then save. You can also click the map to set the pin. In a card, open Places on map to search and pin directly, or use Show on map to jump to a saved place. Map filters places by list. Directions starts a route in Brewlane with the pin as the destination. Choose Light, Street, Dark, Satellite, or Greece aerial from Map style. Greece aerial shows detailed Hellenic Cadastre photography from 2007–2009. Both imagery styles need internet. Greece aerial is for non-commercial viewing. Zoom in on the Light map and select Download area while online, then use Offline map for the saved area. Saved pins and routes stay available offline. Searching for new places and calculating routes require internet.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Plan a route</summary>
              <div class="help-copy">
                <p>Open Map → Plan route. Add saved pins or search for places, reorder the stops, then choose Walking or Driving and select Calculate route. See the route and estimated travel time on the map. Save the itinerary and reopen it in Map → Saved routes. Use Create cards to preview and add missing stop cards to a list. Route calculations send the stop coordinates to FOSSGIS and need internet access. Expand Route timing to set the start time, minutes at each stop, and an optional finish-by time. Timing uses the saved travel estimates and appears on the saved route and in the trip PDF. Use the Hour and Minute controls above the calendar. Use Add stop to search or choose a saved pin, or Pick on map to add a stop directly. Drag the stop to reorder it or use the arrow keys on its handle. Open Map tools to import or export GPX or download a saved trip map.</p>
                <p>Set a visit date on each stop and save the itinerary. The forecast appears directly on the stop, on the selected map pin’s place card, and under Places on map in its linked card. Click the Places on map heading to collapse or expand the entire section. To close the map place card, click × beside its name or press Esc while focused inside it. A linked card’s start date or due date is used if the stop has no visit date. Review and accept the MET Norway terms the first time you enable forecasts. Forecasts need internet access and are available up to nine days ahead.</p>
                <p>In Map → Saved routes, select Export trip PDF to save all itineraries on the board. The PDF includes numbered route diagrams, visit dates, directions links, linked card notes, saved travel estimates, and available forecasts. Calculate and save each route first to include distances and travel times.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Table checklist PDF</summary>
              <div class="help-copy">
                <p>Open Table and choose Export checklist PDF to save the current filtered and sorted rows. Tick the checkboxes in a PDF reader or print a copy.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Google Calendar and iCal</summary>
              <div class="help-copy">
                <p>In the board’s Calendar, expand Google Calendar and iCal to connect Google’s secret iCal address. Google events are read-only and cached locally. Export board dates (.ics) creates a file you can import into Google Calendar.</p>
              </div>
            </details>
          </section>
          <section v-show="selectedTopic === 'trello'" id="help-topic-trello" aria-labelledby="help-title-trello">
            <h2 id="help-title-trello">Trello sync</h2>
            <details class="help-article">
              <summary>Connect and sync Trello</summary>
              <div class="help-copy">
                <p>Open <strong>Home → Trello projects</strong> to add and switch between named Trello connections and choose an existing Trello board. Each linked project keeps its original connection when you switch accounts on Home. Brewlane creates a separate local project or opens its existing link. From inside a Brewlane project, use <strong>Trello</strong> to create a new private Trello board or manage the current link.</p>
                <p>In Trello App Admin, open your app and go to <strong>Authorization → Trello Auth</strong> for the <strong>API Key</strong>. The separate OAuth 2.0 form configures Public and Confidential clients. You can reuse the same API key when adding another connection. Sign in to the Trello account whose boards you want when approving it. For browser approval, add <code>http://127.0.0.1:8765</code> to <strong>Allowed Origins</strong>. On Windows, or if Trello rejects the callback, use <strong>Use an existing API token</strong> and enter your read/write token.</p>
                <p>Keep the linked project open and online. Brewlane starts syncing shortly after you edit a card and checks Trello every 30 seconds. Use <strong>Sync now</strong> for an immediate check. If a field conflicts, open <strong>Needs attention</strong>, choose the value to keep, and select <strong>Apply choices</strong>.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Trello teammates, images, and card details</summary>
              <div class="help-copy">
                <p>Open a card and choose <strong>Assignees → Trello team</strong>. Assigned teammates’ photos appear on board cards. Hover over a photo to see the name. The checklist rows also let you assign a teammate and set a due date.</p>
                <p><strong>Attachments</strong> shows image thumbnails alongside filenames. Click a thumbnail to open the full image. Use <strong>Set cover</strong> next to an image to choose the cover in Trello. Private inline images can appear as separate attachments.</p>
                <p>Sync covers board and list names, card moves and order, tags, priorities, dates, checklists, custom fields, attachments, and regular comments. You can edit your own synced comments. Agent conversations stay local. Priority appears as a separate Trello label, for example <code>Kanri priority: high</code>.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Trello settings and deletions</summary>
              <div class="help-copy">
                <p>Open <strong>Trello → Board settings</strong> to choose a background color. Enable sharing there to store map pins, routes, and Brewlane workflow settings in the Trello board description for other Brewlane clients. Anyone with access to that board can read the stored data. Manage native Trello automation rules in Trello.</p>
                <p>Archive lists. To permanently delete a card, attachment, or your own comment in both apps, choose its delete-in-both-apps action and confirm. Items listed under <strong>Missing from Trello</strong> keep their local copy until you confirm removal.</p>
              </div>
            </details>
          </section>
          <section v-show="selectedTopic === 'agent'" id="help-topic-agent" aria-labelledby="help-title-agent">
            <h2 id="help-title-agent">AI and integrations</h2>
            <details class="help-article">
              <summary>Plan a board with AI</summary>
              <div class="help-copy">
                <p>From Home, open Plan with AI. Describe the project, revise the draft in chat or edit it directly, then click Create board. Reply to any follow-up questions in the fixed composer. Scroll older messages or use Jump to latest. Expand Board options to link a repository or choose a local image.</p>
                <p>Paste a long brief or choose <strong>Attach files</strong> to add PDFs, images, Excel or OpenDocument spreadsheets, CSV, TSV, Markdown, or plain text. Brewlane sends images for visual analysis and reads visible workbook sheets using their saved cell values. Scanned PDFs need OCR first. The composer shows the shared 800 KB text budget and the separate 5 MB image budget. Your selected model may have a lower limit.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Agent and MCP connections</summary>
              <div class="help-copy">
                <p>Open Settings → Connections to copy the local MCP client configuration or select Local Codex, OpenAI API, or Claude API. That provider powers Plan with AI and card mentions independently of MCP.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Git history</summary>
              <div class="help-copy">
                <p>In Plan with AI, open Board options and use Git repository to turn on Git history before sending your first message. You can also enable it in New Board. Choose the top-level folder of a local repository. Select Open in Git history to see it first when you open the board. On existing boards, open Board menu → Git history to enable it.</p>
                <p>The graph shows local commits, merges, and branch and tag labels. Select a commit to see its message and changed files. Use Repository settings to change the folder or opening view. Refresh rereads local history, including any remote-tracking branches already fetched by Git. Push events, forks, and pull requests aren’t part of local history.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Voice dictation</summary>
              <div class="help-copy">
                <p>Use the microphone beside the board notifications to dictate to your agent. Review the transcript and send it directly from the board. Ask the agent to create, move, complete, or edit cards, or ask a question about the board. If a target is ambiguous, answer the agent in the same conversation. Replies appear in the microphone panel and Notifications. You can also select Dictate in Plan with AI or card comments. Recordings run for up to two minutes and are transcribed on this device.</p>
              </div>
            </details>
            <details class="help-article">
              <summary>Ask the agent</summary>
              <div class="help-copy">
                <p>Open a card → Comments. Type <kbd>@</kbd> or click <strong>@ Mention</strong>, choose the agent, write your request, then click <strong>Send</strong>. For example, “Create a card titled Review notes in To do” or “Move this card to Done”.</p>
                <p>Replies appear as Markdown on the card. The board bell shows a new reply, and the optional desktop alert uses the same notification settings as deadline reminders. Keep the board open for Brewlane to receive replies as they arrive. Automatic mentions use your selected agent provider.</p>
                <p>In board chat, you can also ask to rename the board or create, rename, archive, or restore a list. The agent can edit card dates, priority, tags, local assignees, checklist items, and card map pins. For example, “Add Drepano Beach, Igoumenitsa, to Places on map on the Dec 13 card.” Give a town or coordinates if a place name is ambiguous.</p>
                <p>A connected MCP agent can read its inbox, reply, and queue create or move jobs. Open the source board for moves or the destination board for new cards, then check the job result. The agent can move cards assigned to it through MCP. A card mention can also request bulk completion and moves on the current board.</p>
              </div>
            </details>
          </section>
          <section v-show="selectedTopic === 'shortcuts'" id="help-topic-shortcuts" aria-labelledby="help-title-shortcuts">
            <h2 id="help-title-shortcuts">{{ $t("modals.help.shortcuts") }}</h2>
            <dl class="help-shortcuts">
              <div v-for="shortcut in shortcuts" :key="shortcut.label">
                <dt>
                  <kbd>{{ osType === "darwin" ? "⌘" : $t("modals.help.ctrlKey") }}</kbd>
                  <kbd v-for="key in shortcut.keys" :key="key">{{ key === "Alt" && osType === "darwin" ? "⌥" : key }}</kbd>
                </dt>
                <dd>{{ $t(shortcut.label).replace(/^[- ]+/, "") }}</dd>
              </div>
            </dl>
          </section>
          <section v-show="selectedTopic === 'credits'" id="help-topic-credits" aria-labelledby="help-title-credits" class="help-credits">
            <h2 id="help-title-credits">Support and credits</h2>
            <p>Brewlane is an independent fork of Kanri. Thank you to Trobonox and the Kanri contributors for creating and maintaining the original project.</p>
            <ul class="help-links">
              <li><a href="https://github.com/Pavlos1993/Kanri_Pavlos_Vertion/issues" target="_blank" rel="noopener noreferrer">Report a Brewlane issue</a></li>
              <li><a href="https://www.kanriapp.com/getting-started/faq" target="_blank" rel="noopener noreferrer">Kanri documentation</a></li>
              <li><a href="https://github.com/trobonox/kanri/issues" target="_blank" rel="noopener noreferrer">Kanri issues</a></li>
              <li><a href="https://discord.gg/AVqHrvxB9C" target="_blank" rel="noopener noreferrer">Kanri community Discord</a></li>
            </ul>
            <p>{{ $t("modals.help.creditsText1") }}</p>
            <p>{{ $t("modals.help.creditsText2") }}</p>
            <p>{{ $t("modals.help.copyrights", { email: "hello@trobo.dev" }) }}</p>
            <p>{{ $t("modals.help.version", { major: versionInfo.buildMajor, minor: versionInfo.buildMinor, revision: versionInfo.buildRevision }) }}</p>
            <NuxtLink to="/licenses" @click="$emit('closeModal')">
              {{ $t("modals.help.thirdPartyLicenseNotices") }}
            </NuxtLink>
          </section>
        </div>
      </section>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import Modal from "@/components/Modal.vue";
import versionInfo from "@/version_info.json";
import { XMarkIcon } from "@heroicons/vue/24/solid";
import { platform } from "@tauri-apps/plugin-os";

defineProps<{ active: boolean }>();
defineEmits<{ closeModal: [] }>();

const topics = [
  { id: "boards", label: "Boards and cards" },
  { id: "planning", label: "Calendar and maps" },
  { id: "trello", label: "Trello sync" },
  { id: "agent", label: "AI and integrations" },
  { id: "shortcuts", label: "Shortcuts" },
  { id: "credits", label: "Support and credits" },
] as const;

const shortcuts = [
  { keys: ["B"], label: "modals.help.ctrl+b" },
  { keys: ["D"], label: "modals.help.ctrl+d" },
  { keys: ["T"], label: "modals.help.ctrl+t" },
  { keys: ["N"], label: "modals.help.ctrl+n" },
  { keys: ["Alt", "←", "→"], label: "modals.help.ctrl+alt+<>" },
  { keys: ["+", "−"], label: "modals.help.ctrl++-" },
];

type TopicId = (typeof topics)[number]["id"];
const selectedTopic = ref<TopicId>("boards");
const helpBody = ref<HTMLElement | null>(null);
const osType = ref("");

function selectTopic(topic: TopicId) {
  selectedTopic.value = topic;
  if (helpBody.value) helpBody.value.scrollTop = 0;
}

onMounted(() => {
  osType.value = platform();
});
</script>

<style scoped>
/* Hallmark · app screen: Brewlane Help · theme: Brewlane · v2.0.0 */
/* Critique: Keep credits visible and let one topic group occupy the reading pane. */
.help-guide {
  display: flex;
  flex-direction: column;
  width: min(45rem, calc(100dvw - 4.5rem));
  height: min(39rem, calc(100dvh - 4rem));
  color: var(--text);
}

.help-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  padding-bottom: 0.75rem;
}

.help-header h1 {
  min-width: 0;
  overflow-wrap: break-word;
  font-size: 1.5rem;
  font-weight: 650;
  letter-spacing: -0.025em;
}

.help-header p,
.help-copy,
.help-credits p {
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.help-header p {
  margin-top: 0.25rem;
  color: var(--text-dim-1);
  font-size: 0.875rem;
}

.help-guide a {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.help-close {
  display: grid;
  flex: none;
  width: 2rem;
  height: 2rem;
  place-items: center;
  border-radius: 0.5rem;
}

.help-navigation {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--desktop-edge);
}

.help-navigation button {
  min-height: 2rem;
  padding-inline: 0.625rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
}

.help-navigation button:hover,
.help-close:hover,
.help-article summary:hover {
  background: var(--elevation-2);
}

.help-navigation button[aria-pressed="true"] {
  background: var(--accent);
  color: var(--text-buttons);
  font-weight: 600;
}

.help-body {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  padding: 1rem 0.25rem 0.25rem;
}

.help-body h2 {
  margin-bottom: 0.5rem;
  font-size: 1.125rem;
  font-weight: 650;
}

.help-article,
.help-shortcuts > div {
  border-bottom: 1px solid var(--desktop-edge);
}

.help-article summary {
  cursor: pointer;
  min-height: 2.5rem;
  padding: 0.625rem 0.5rem;
  border-radius: 0.35rem;
  font-size: 0.9375rem;
  font-weight: 600;
}

.help-copy {
  display: grid;
  gap: 0.65rem;
  max-width: 68ch;
  padding: 0.25rem 0.5rem 1rem;
}

.help-shortcuts > div {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  padding: 0.625rem 0;
}

.help-shortcuts dt {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  min-width: 8.5rem;
}

.help-shortcuts kbd {
  min-width: 1.5rem;
  padding: 0.125rem 0.25rem;
  border: 1px solid var(--desktop-edge);
  border-radius: 0.3rem;
  background: var(--elevation-2);
  font: inherit;
  font-size: 0.875rem;
  text-align: center;
}

.help-credits p,
.help-links {
  margin-block: 0.65rem;
}

.help-links li + li {
  margin-top: 0.4rem;
}

.help-guide :is(button, summary, a):focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
</style>
