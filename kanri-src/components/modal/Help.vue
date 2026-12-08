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
  <Modal @closeModal="$emit('closeModal')">
    <template #content>
      <main class="max-h-[calc(100dvh-5rem)] max-w-3xl overflow-y-auto pr-3">
        <div class="flex flex-row items-start justify-between">
          <h1 class="pointer-events-auto pr-5 text-2xl font-bold">
            {{ $t("modals.help.title") }}
          </h1>
          <XMarkIcon
            class="text-accent-hover size-6 cursor-pointer"
            @click="$emit('closeModal')"
          />
        </div>
        <h2 class="text-md text-dim-3 mb-4">
          {{ $t("modals.help.resources") }}
        </h2>
        <section class="mb-5 space-y-2" aria-label="Local Brewlane features">
          <h3 class="text-xl font-bold">Using Brewlane</h3>
          <p class="text-dim-1 text-sm">Brewlane is a fork of <a class="underline" href="https://github.com/trobonox/kanri" target="_blank" rel="noopener noreferrer">Kanri</a>, originally created by Trobonox with contributions from the Kanri community.</p>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Use the board menu</summary>
            <p class="mt-2">Open the three-dot menu in the board’s upper-right corner. Find Timeline under <strong>Views and planning</strong>, Bulk move and templates under <strong>Cards and workflows</strong>, and the activity log and undo under <strong>Activity and recovery</strong>. Background, Map, pinning, and export are under <strong>Board settings</strong>.</p>
            <p class="mt-2">On a short window, scroll inside the menu to see the rest. Use the arrow keys to move, Enter to select, and Escape to close.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Find anything, undo, and recover a board</summary>
            <p class="mt-2">Press <strong>Ctrl+K</strong> or click <strong>Find anything</strong> in the sidebar. Search boards, cards, and saved searches. Use the arrow keys to select a result and Enter to open it.</p>
            <p class="mt-2">Use <strong>Ctrl+Z</strong> to undo card moves within a board, completion, archiving, and supported agent batches. Use <strong>Ctrl+Shift+Z</strong> to redo. These actions also appear in the board menu. Local undo history lasts while the board is open and can reset after an intervening edit or sync.</p>
            <p class="mt-2">Open <strong>Board recovery</strong> from the board menu. Select a saved version, expand a list to inspect its cards, then choose <strong>Restore as copy</strong>. For versions across all boards, including deleted boards, open <strong>Settings → Board recovery</strong> or find Board recovery with Ctrl+K.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Schedule a time block</summary>
            <p class="mt-2">Open a card and expand <strong>Calendar time block</strong>. Choose start and end dates and times, apply each picker, then click <strong>Save time block</strong>. Switch to Calendar to see it alongside deadlines and imported events. Time blocks are included in the board’s iCal export.</p>
          </details>
          <details open class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Connect and sync Trello</summary>
            <p class="mt-2">Open <strong>Home → Trello</strong> to connect your account and choose an existing Trello board. Kanri creates a separate local project or opens its existing link. From inside a Kanri project, use <strong>Trello</strong> to create a new private Trello board or manage the current link.</p>
            <p class="mt-2">Generate an API key in your Trello app’s <strong>Trello Auth</strong> settings. For browser approval, add <code>http://127.0.0.1:8765</code> to <strong>Allowed Origins</strong>. If Trello rejects the callback, use <strong>Use an existing API token</strong> and enter your read/write token.</p>
            <p class="mt-2">Keep the linked project open and online. Kanri starts syncing shortly after you edit a card and checks Trello every 30 seconds. Use <strong>Sync now</strong> for an immediate check. If a field conflicts, open <strong>Needs attention</strong>, choose the value to keep, and select <strong>Apply choices</strong>.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Trello teammates, images, and card details</summary>
            <p class="mt-2">Open a card and choose <strong>Assignees → Trello team</strong>. Assigned teammates’ photos appear on board cards. Hover over a photo to see the name. The checklist rows also let you assign a teammate and set a due date.</p>
            <p class="mt-2"><strong>Attachments</strong> shows image thumbnails alongside filenames. Click a thumbnail to open the full image. Use <strong>Set cover</strong> next to an image to choose the cover in Trello. Private inline images can appear as separate attachments.</p>
            <p class="mt-2">Sync covers board and list names, card moves and order, tags, priorities, dates, checklists, custom fields, attachments, and regular comments. You can edit your own synced comments. Agent conversations stay local. Priority appears as a separate Trello label, for example <code>Kanri priority: high</code>.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Trello settings and deletions</summary>
            <p class="mt-2">Open <strong>Trello → Board settings</strong> to choose a background color. Enable sharing there to store map pins, routes, and Kanri workflow settings in the Trello board description for other Kanri clients. Anyone with access to that board can read the stored data. Manage native Trello automation rules in Trello.</p>
            <p class="mt-2">Archive lists. To permanently delete a card, attachment, or your own comment in both apps, choose its delete-in-both-apps action and confirm. Items listed under <strong>Missing from Trello</strong> keep their local copy until you confirm removal.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Plan a board with AI</summary>
            <p class="mt-2">From Home, open Plan with AI. Describe the project, revise the draft in chat or edit it directly, then click Create board. Reply to any follow-up questions in the fixed composer. Scroll older messages or use Jump to latest. Expand Board options to link a repository or choose a local image.</p>
            <p class="mt-2">Paste a long brief or choose <strong>Attach files</strong> to add PDFs, images, Excel workbooks, CSV, TSV, or text. Kanri sends images for visual analysis and reads visible workbook sheets using their saved cell values. Scanned PDFs need OCR first. The composer shows the shared 800 KB text budget and the separate 5 MB image budget. Your selected model may have a lower limit.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Agent and MCP connections</summary>
            <p class="mt-2">Open Settings → Connections to copy the local MCP client configuration or select Local Codex, OpenAI API, or Claude API. That provider powers Plan with AI and card mentions independently of MCP.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Git history</summary>
            <p class="mt-2">In Plan with AI, open Board options and use Git repository to turn on Git history before sending your first message. You can also enable it in New Board. Choose the top-level folder of a local repository. Select Open in Git history to see it first when you open the board. On existing boards, open Board menu → Git history to enable it.</p>
            <p class="mt-2">The graph shows local commits, merges, and branch and tag labels. Select a commit to see its message and changed files. Use Repository settings to change the folder or opening view. Refresh rereads local history, including any remote-tracking branches already fetched by Git. Push events, forks, and pull requests aren’t part of local history.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Map view</summary>
            <p class="mt-2">Select Add a Map view when creating a board, or choose Board menu → Enable Map view. In Map, select Add place, search a place or address, choose a result, then save. You can also click the map to set the pin. In a card, open Places on map to search and pin directly, or use Show on map to jump to a saved place. Map filters places by list. Directions starts a route in Kanri with the pin as the destination. Choose Light, Street, Dark, Satellite, or Greece aerial from Map style. Greece aerial shows detailed Hellenic Cadastre photography from 2007–2009. Both imagery styles need internet. Greece aerial is for non-commercial viewing. Zoom in on the Light map and select Download area while online, then use Offline map for the saved area. Saved pins and routes stay available offline. Searching for new places and calculating routes require internet.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Plan a route</summary>
            <p class="mt-2">Open Map → Plan route. Add saved pins or search for places, reorder the stops, then choose Walking or Driving and select Calculate route. See the route and estimated travel time on the map. Save the itinerary and reopen it in Map → Saved routes. Use Create cards to preview and add missing stop cards to a list. Route calculations send the stop coordinates to FOSSGIS and need internet access. Expand Route timing to set the start time, minutes at each stop, and an optional finish-by time. Timing uses the saved travel estimates and appears on the saved route and in the trip PDF. Use the Hour and Minute controls above the calendar. Use Add stop to search or choose a saved pin, or Pick on map to add a stop directly. Drag the stop to reorder it or use the arrow keys on its handle. Open Map tools to import or export GPX or download a saved trip map.</p>
            <p class="mt-2">Set a visit date on each stop and save the itinerary. The forecast appears directly on the stop, on the selected map pin’s place card, and under Places on map in its linked card. Click the Places on map heading to collapse or expand the entire section. To close the map place card, click × beside its name or press Esc while focused inside it. A linked card’s start date or due date is used if the stop has no visit date. Review and accept the MET Norway terms the first time you enable forecasts. Forecasts need internet access and are available up to nine days ahead.</p>
            <p class="mt-2">In Map → Saved routes, select Export trip PDF to save all itineraries on the board. The PDF includes numbered route diagrams, visit dates, directions links, linked card notes, saved travel estimates, and available forecasts. Calculate and save each route first to include distances and travel times.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Table checklist PDF</summary>
            <p class="mt-2">Open Table and choose Export checklist PDF to save the current filtered and sorted rows. Tick the checkboxes in a PDF reader or print a copy.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Google Calendar and iCal</summary>
            <p class="mt-2">In the board’s Calendar, expand Google Calendar and iCal to connect Google’s secret iCal address. Google events are read-only and cached locally. Export board dates (.ics) creates a file you can import into Google Calendar.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Voice dictation</summary>
            <p class="mt-2">Use the microphone beside the board notifications to dictate to your agent. Review the transcript and send it directly from the board. Ask the agent to create, move, complete, or edit cards, or ask a question about the board. If a target is ambiguous, answer the agent in the same conversation. Replies appear in the microphone panel and Notifications. You can also select Dictate in Plan with AI or card comments. Recordings run for up to two minutes and are transcribed on this device.</p>
          </details>
          <details open class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Ask the agent</summary>
            <p class="mt-2">Open a card → Comments. Type <kbd>@</kbd> or click <strong>@ Mention</strong>, choose the agent, write your request, then click <strong>Send</strong>. For example, “Create a card titled Review notes in To do” or “Move this card to Done”.</p>
            <p class="mt-2">Replies appear as Markdown on the card. The board bell shows a new reply, and the optional desktop alert uses the same notification settings as deadline reminders. Keep the board open for Kanri to receive replies as they arrive. Automatic mentions use your selected agent provider.</p>
            <p class="mt-2">In board chat, you can also ask to rename the board or create, rename, archive, or restore a list. The agent can edit card dates, priority, tags, Kanri assignees, checklist items, and card map pins. For example, “Add Drepano Beach, Igoumenitsa, to Places on map on the Dec 13 card.” Give a town or coordinates if a place name is ambiguous.</p>
            <p class="mt-2">A connected MCP agent can read its inbox, reply, and queue create or move jobs. Open the source board for moves or the destination board for new cards, then check the job result. The agent can move cards assigned to it through MCP. A card mention can also request bulk completion and moves on the current board.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Boards, lists, and workflows</summary>
            <p class="mt-2">Use the board menu for Workflow rules, Bulk move, Timeline, List celebrations, Activity log, and Edit Tags. The Workflow rules screen has separate triggers for checklist completion, marking a card complete, and entering a list. Add a workflow button there to run a saved move, assignment, deadline, or agent instruction from the top of a card.</p>
            <p class="mt-2">Open Linked cards on a card to add a blocker, link a parent, or create a subcard. The parent shows completed subcards. Use Ready to work or Blocked in the board filter, and look for blocker labels on Timeline.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Project overview, agent queue, and notes</summary>
            <p class="mt-2">Open Project overview from the board menu to see deadlines, blockers, and ready cards. Agent work queue shows unfinished cards assigned to the agent. Select Start to review and send a brief. Select a card title to open its replies.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Project notes</summary>
            <p class="mt-2">Open <strong>Board menu → Project notes</strong>. Create separate notes for the project brief, decisions, and reference links. Search the notebook by title or content. Use the formatting toolbar in <strong>Write</strong> and check the result in <strong>Preview</strong>. Notes save automatically and are included with board exports and recovery snapshots.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Search across boards</summary>
            <p class="mt-2">Open <strong>Search cards</strong> from Home or the board menu. Search names, descriptions, checklist items, and tags across boards. Filter by status, priority, or assignee and save searches you use often.</p>
          </details>
          <details class="rounded-md border border-elevation-3 p-2 text-sm">
            <summary class="cursor-pointer font-semibold">Inside a card</summary>
            <p class="mt-2">Use the description toolbar for formatting, images, and inline files. Open Attachments to preview images or open a file. Create named checklists and use To card to convert an item. Open Assignees directly below Places on map to manage who is assigned. Expand Move card or Reminders and repeat for those settings.</p>
          </details>
        </section>
        <h3 class="mb-2 text-xl font-bold">
          {{ $t("modals.help.shortcuts") }}
        </h3>
        <ul class="ml-2 flex flex-col gap-2">
          <li>
            <kbd
              v-if="osType === 'darwin'"
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              <svg
                class="size-3 shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"
                />
              </svg>
            </kbd>
            <kbd
              v-else
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              {{ $t("modals.help.ctrlKey") }}
            </kbd>
            +
            <kbd
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              b
            </kbd>
            {{ $t("modals.help.ctrl+b") }}
          </li>
          <li>
            <kbd
              v-if="osType === 'darwin'"
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              <svg
                class="size-3 shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"
                />
              </svg>
            </kbd>
            <kbd
              v-else
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              {{ $t("modals.help.ctrlKey") }}
            </kbd>
            +
            <kbd
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              d
            </kbd>
            {{ $t("modals.help.ctrl+d") }}
          </li>
          <li>
            <kbd
              v-if="osType === 'darwin'"
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              <svg
                class="size-3 shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"
                />
              </svg>
            </kbd>
            <kbd
              v-else
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              {{ $t("modals.help.ctrlKey") }}
            </kbd>
            +
            <kbd
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              t
            </kbd>
            {{ $t("modals.help.ctrl+t") }}
          </li>
          <li>
            <kbd
              v-if="osType === 'darwin'"
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              <svg
                class="size-3 shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"
                />
              </svg>
            </kbd>
            <kbd
              v-else
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              {{ $t("modals.help.ctrlKey") }}
            </kbd>
            +
            <kbd
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              n
            </kbd>
            {{ $t("modals.help.ctrl+n") }}
          </li>
          <li>
            <kbd
              v-if="osType === 'darwin'"
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              <svg
                class="size-3 shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"
                />
              </svg>
            </kbd>
            <kbd
              v-else
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              {{ $t("modals.help.ctrlKey") }}
            </kbd>
            +
            <kbd
              v-if="osType === 'darwin'"
              class="inline-flex min-h-[30px] min-w-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
            >
              <svg
                class="size-3 shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M3 3h6l6 18h6" />
                <path d="M14 3h7" />
              </svg>
            </kbd>
            <kbd
              v-else
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              alt
            </kbd>
            +
            <kbd
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              &lt;
            </kbd>
            <kbd
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              &gt;
            </kbd>
            {{ $t("modals.help.ctrl+alt+<>") }}
          </li>
          <li>
            <kbd
              v-if="osType === 'darwin'"
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              <svg
                class="size-3 shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"
                />
              </svg>
            </kbd>
            <kbd
              v-else
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              {{ $t("modals.help.ctrlKey") }}
            </kbd>
            +
            <kbd
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              +
            </kbd>
            <kbd
              class="inline-flex min-h-[30px] items-center justify-center rounded-md border border-gray-200 bg-white px-1.5 py-1 font-mono text-sm text-gray-800 shadow-[0px_2px_0px_0px_rgba(0,0,0,0.08)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:shadow-[0px_2px_0px_0px_rgba(255,255,255,0.1)]"
            >
              -
            </kbd>
            {{ $t("modals.help.ctrl++-") }}
          </li>
        </ul>
        <h3 class="mb-2 mt-4 text-xl font-bold">
          {{ $t("modals.help.support") }}
        </h3>
        <div class="flex flex-row gap-3">
          <a
            href="https://www.kanriapp.com/getting-started/faq"
            target="_blank"
            class="border-elevation-3 bg-elevation-3-hover flex flex-row items-center gap-2 rounded-md border px-4 py-1.5 transition-colors duration-300"
          >
            <BookOpenIcon class="size-6" />
            {{ $t("modals.help.docs") }}
          </a>
          <a
            href="https://github.com/trobonox/kanri/issues"
            target="_blank"
            class="border-elevation-3 bg-elevation-3-hover flex flex-row items-center gap-2 rounded-md border px-4 py-1.5 transition-colors duration-300"
          >
            <IconGithub class="size-6" />
            {{ $t("modals.help.github") }}
          </a>
          <a
            href="https://discord.gg/AVqHrvxB9C"
            target="_blank"
            class="border-elevation-3 bg-elevation-3-hover flex flex-row items-center gap-2 rounded-md border px-4 py-1.5 transition-colors duration-300"
          >
            <IconDiscord class="size-6" />
            {{ $t("modals.help.discord") }}
          </a>
        </div>
        <h3 class="mb-1 mt-4 text-xl font-bold">
          {{ $t("modals.help.creditsTitle") }}
        </h3>
        <div class="block max-w-2xl">
          <p class="text-dim-2 text-sm">
            {{ $t("modals.help.creditsText1") }}
            <br />
          </p>
          <p class="text-dim-2 text-sm">
            {{ $t("modals.help.creditsText2") }}
          </p>
        </div>
        <p class="mb-2 pt-2">
          {{ $t("modals.help.copyrights", { email: "hello@trobo.dev" }) }}<br />
          <img class="mb-2 mt-3 block" src="/brewlane/brewlane-lime-badge.svg" alt="Brewlane" width="150" height="47" />
          <span class="text-accent-lighter">
            {{
              $t("modals.help.version", {
                major: versionInfo.buildMajor,
                minor: versionInfo.buildMinor,
                revision: versionInfo.buildRevision,
              })
            }}
          </span>
          -
          <nuxt-link
            class="text-accent text-accent-darker-hover"
            to="/licenses"
            @click="$emit('closeModal')"
          >
            {{ $t("modals.help.thirdPartyLicenseNotices") }}
          </nuxt-link>
        </p>
      </main>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import Modal from "@/components/Modal.vue";
import versionInfo from "@/version_info.json";
import { XMarkIcon } from "@heroicons/vue/24/solid";
import { BookOpenIcon } from "@heroicons/vue/24/outline";
import { platform } from "@tauri-apps/plugin-os";

const osType = ref("");

onMounted(async () => {
  osType.value = platform();
});

defineEmits<{
  (e: "closeModal"): void;
}>();
</script>

<style scoped>
ul {
  list-style-type: circle;
  list-style-position: inside;
}
</style>
