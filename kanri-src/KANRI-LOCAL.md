# Brewlane user guide

Brewlane is a fork of [Kanri](https://github.com/trobonox/kanri), originally created by Trobonox with contributions from the Kanri community.

## Browse boards and themes

Home groups **Search cards**, **Trello projects**, and **Plan with AI** above the board grid. On an open project, the header groups shortcuts above the view tabs and filters. To pin or unpin a project view, hover its row in the board menu and use the pin. With a keyboard, focus the row and press Right Arrow to reach the pin.

Open **Settings → Theme** to choose Harbor Glass, Amber Dusk, Moss & Stone, or Rose Paper. The preview shows the palette before you select it. Themes apply across the app, and the system preference switch follows your device’s light or dark mode. Choose **Custom** to edit or import a palette.

## Archive and restore cards or lists

Use **Archive card** on a board card or in its right-click menu. The card editor also offers this action under **Card actions**. Open **Board menu → Archive** to restore a card or list or remove it sooner with **Delete permanently**. Items leave the archive 30 days after they were archived. The Archive removes local copies. Linked Trello copies and older Board Recovery snapshots follow their own retention rules.

## Plan a board and choose a background

Open **Home → Plan with AI**. Describe the project, revise the draft in chat or directly in the preview, and select **Create board** when ready. The agent may ask follow-up questions before drafting. Scroll the conversation independently, or select **Jump to latest** to return to the newest reply. Expand **Board options** to link Git or choose a local image.

Use **Attach files** to include PDF, Excel, OpenDocument spreadsheets, CSV, TSV, Markdown, plain text, or images. Kanri extracts selectable PDF text and reads visible sheets with their saved cell values. It sends supported images directly to the chosen model for visual analysis. Run OCR on scanned PDFs before attaching them.

Paste a long brief without the old character cap. The composer shows the shared 800 KB budget for text, extracted file contents, history, and the draft. Images have a separate 5 MB combined budget. You can attach up to 12 files and remove them before sending. The selected model may have a lower limit or require image support.

**Settings → Connections** shows the local MCP configuration and lets you choose Local Codex, OpenAI API, or Claude API. For a direct provider, enter a supported model ID and save the API key in the system credential store.

## Sync a Trello board

Open **Home → Trello projects** to connect your account and select an existing board. Kanri creates a separate local project or opens its existing link. From a Kanri project, open **Trello** to create a new private Trello board or manage the current link.

Keep the linked project open and online. Select **Trello → Sync now** to check immediately. Card images appear on the board and under **Attachments**. Assign teammates under **Assignees → Trello team**. See the [Trello sync guide](../docs/TRELLO.md) for setup, field coverage, and conflict and deletion controls.

## View Git history

In **Plan with AI**, expand **Board options**, then use **Git repository** and select **Add a Git history view**. You can set this up before sending your first message. The same option is available in **New board**. Choose the top-level folder of a local repository, or link it later from **Board menu → Git history**. **Open in Git history** makes this the first view when you open that board. You can change these options under **Repository settings** in Git history.

The local, read-only view requires Git on your computer. It shows commits, merges, branches, tags, and already fetched remote-tracking branches. Select a commit to see its message and changed files. Use **Refresh** after Git activity and **Load older commits** to see more history. Kanri displays up to 2,000 commits. Push events, pull requests, and forks require a hosting service connection.

## Plan places on a map

Enable **Add a Map view** from New Board or **Plan with AI → Board options**, or choose **Board menu → Enable Map view** on an existing board. In **Map**, select **Add place**, search a place name or address, choose a result, and select **Save place**. You can also click the map or use **Enter coordinates**. Open an individual card and expand **Places on map** to search and pin a place to that card. Use **Show on map** to jump to the pin. You can filter pins by list, open the linked card, or use **Directions** to plan an in-app route to the pin.

Pins are saved with the board. Change **Map style** to Light, Street, Dark, Satellite, or Greece aerial. Satellite uses online NASA imagery at regional resolution. Greece aerial streams detailed Hellenic Cadastre photography from 2007–2009 for non-commercial viewing. Downloads and Offline map use Light. Zoom in and select **Download area** while online to save the visible area and nearby zoom levels. Select **Offline map** to use the download. Pins and saved itineraries are available offline, and place search can find saved board pins. Searching for new places and calculating new routes require a connection. **Hide Map view** preserves the pins.

If the Greece download is installed on this device, **Greece offline** opens its country overview. Zoom in while online and download an individual area for more street detail.

## Plan a multi-stop route

Open **Map → Plan route**, give the itinerary a name, and use **Add stop** to search or choose a saved pin, or **Pick on map** to add a point directly. Drag the handle to reorder, or focus it and use the Up and Down keys. Select a stop to edit its name, visit date, stay duration, or weather. Use **Fit route** to recenter when you want to. Choose **Driving** or **Walking** and select **Calculate route** to draw the route and see estimated distance and time for each leg. Kanri sends the stop coordinates to the FOSSGIS routing service when you calculate. Calculations require internet access and do not require an API key.

Use **Save itinerary** to keep the route on the board, then reopen it from **Map → Saved routes**. Select **Directions** on a pin to start an in-app route with that pin as the destination. If you want tasks for the trip, expand **Create cards**, choose a destination list, and confirm the preview. Kanri adds one card per stop that does not already have a linked card. Saved itineraries and previously calculated estimates remain available offline.

Set a **Visit date** on each stop and save the itinerary. Kanri shows the forecast directly on the stop, in the selected map pin’s place card, and under **Places on map** in the linked card. Click the **Places on map** heading to collapse or expand the entire section. To close a place card on the map, select **×** beside its name or press **Esc** while focused inside it. If a stop has no visit date, Kanri uses the linked card’s start date, then its due date when available.

The forecast shows expected midday conditions, temperatures, and wind speeds in your device’s time zone. Review and accept the MET Norway terms before enabling forecasts. Forecasts require internet access and cover up to nine days ahead.

Open **Map → Saved routes → Map tools → Export trip PDF** to save every itinerary on the board. The PDF includes a numbered offline route diagram for each itinerary, visit dates, coordinates, clickable Google Maps directions, linked card descriptions, saved distance and time estimates, and any available forecasts. Calculate and save each route first to include estimates. An itinerary without calculations includes the stop order.

### Time a route

In **Plan route**, expand **Route timing** and open **Start at first stop**, choose **Hour** and **Minute** at the top, then choose the day and select **Apply**. Enter the minutes you plan to stay at each stop and optionally a **Finish by** time. Calculate the route once to see estimated arrivals and finish time. Changing the schedule reuses saved travel estimates, including offline. Reordering stops or changing travel mode requires a new calculation. The map flags a late finish or an arrival on a different day from the visit date. Times use the device’s time zone. Save the itinerary to see the schedule under **Saved routes** and include it in the trip PDF.

### Exchange GPX files

To link a place to a card, open **Places on map** from the card.

Choose **Map tools → Import GPX** from Places or Saved routes. Waypoints become board places, route points become route stops, and tracks retain their drawn path. Long GPX routes are reduced to at most 12 editable stops while the full imported path remains visible. GPX tracks have no Kanri travel-time estimate until you calculate one. **Export pins GPX** exports the visible pins. **Export route GPX** exports the selected route’s stops and path for another mapping app.

### Download a trip map

Open **Saved routes**, select a route, and choose **Map tools → Download trip map**. Kanri caches the Light map around the saved path and stops. A route without a calculated or imported path downloads around its stops. The card shows the saved zoom levels and approximate download size. Turn on **Offline map** to use the cached tiles. New place searches and road routing still require internet. Detailed imported tracks and offline coverage stay on this device when using Trello sync.

## Export a checklist from Table

Open **Table → Export checklist PDF** to save the cards currently shown, in their current order. The PDF includes the list, deadline, and priority when available. Completed cards start checked. Tick boxes in a PDF reader that supports forms, or print the checklist. Changes made in the PDF stay in that copy.

## Connect Google Calendar

From the board’s **Calendar** view, expand **Google Calendar and iCal**. In Google Calendar, find **Settings → Integrate calendar → Secret address in iCal format**, then paste it into Kanri and connect. Kanri keeps the address and a cached copy of the feed in local app data, separate from board exports. Google events are read-only and refresh when the Calendar is open online.

Select **Export board dates (.ics)** to save your board deadlines, start dates, and checklist dates as an iCalendar file. Import it from **Google Calendar → Settings → Import & export**. Importing makes a copy of the events.

## Dictate to the agent

Use the microphone beside board notifications to dictate a board-wide agent request. The agent can create, move, complete, and edit cards, update checklist items and card map pins, rename the board, and create, rename, archive, or restore lists. Review and send the transcript from the board. Follow-up questions and replies are saved in the board conversation, and Notifications opens the conversation. You can also use **Dictate** in Plan with AI or card comments. Speak for up to two minutes, then select **Stop recording** if you finish early. Kanri uses the installed local Whisper model to fill the message. Review the text and send it when ready. Card dictation adds the agent mention. On Linux, this uses PipeWire and the local Whisper setup under `~/.local/share/kanri-install/voice`.

### Try a board request

- “Create a card called Book the ferry in To do.”
- “Rename Book the ferry to Confirm ferry tickets and set its due date to Friday.”
- “Mark Confirm ferry tickets complete and move it to Done.”
- “Add Drepano Beach, Igoumenitsa, to Places on map on the Dec 13 card.”

For a board request, the provider receives the message, recent conversation, and active card and list metadata. If more than one card fits, name the list in your follow-up. Check **Settings → Connections → Local dictation** for the local recorder and model status. The setup check leaves the microphone off.

## Ask the agent on a card

Open a card and expand **Comments**. Type `@` or click **@ Mention**. Pick the agent, write a request, and select **Send**. Kanri sends the request, card text, and recent comments to the selected agent provider. The comment shows whether the agent is awaiting a reply, replied, or failed.

Try one of these requests:

- `@ChatGPT Review this card and write a three-step plan.`
- `@ChatGPT Create a card titled Review the plan in To do.`
- `@ChatGPT Move this card to Done.`
- `@ChatGPT Mark this card complete.`
- `@ChatGPT Mark all fishing cards complete and move them to Done.`

You can ask the agent to create a set of cards from a plan. If you skip the destination, it uses an available To do, Todo, or Inbox list.

Bulk requests can include up to 100 cards on the current board. The agent can update card titles, descriptions, dates, priorities, labels, Kanri assignees, checklist items, and card map pins. Give the town or region when adding a pin by name, or provide coordinates for an exact spot.

Replies can contain headings, lists, tables, links, and code. Kanri shows the new reply under the board bell. **Bell → Rules → Show desktop alerts** also enables Ubuntu alerts for replies. Kanri imports replies and runs queued card actions while the relevant board is open. If you leave the board, open it again to collect a pending reply or job.

## Use the MCP connector

Restart the MCP client after an update to discover new tools. Use `list_boards` to get board and list IDs.

- `agent_inbox` lists assigned cards and their events. Open a card with `get_card` and post a reply with `post_agent_comment`.
- `create_card` queues a card on the destination board. `move_card` queues a move on the source board and accepts a destination board for cross-board moves. The card must be assigned to the agent when the move is applied.
- `get_card_job` reports `queued`, `done`, or `failed`. For a retry, pass the same UUID as `requestId` to avoid submitting two jobs.

## Plan, organize, and find cards

Open **Board menu → Activity log** for recent changes across the board. Select an active card name to open it.

- **Board menu → Workflow rules** sets separate destinations for checking the last checklist item and marking a card complete. You can also set start dates on arrival and name the AI assignee.
- **Board menu → Bulk move**, **Timeline**, and **List celebrations** handle groups of cards, date ranges, and effects when cards enter a list. **Edit Tags** lets you use swatches or a custom color.
- **Search cards** opens from Home or the board menu. Search across boards, filter by status, priority, or assignee, and save searches you reuse.
- On a card, use **Description** for rich text, pasted images, and local attachments. Add named checklists or use **To card** to promote an item. Expand **Assignees** directly below **Places on map** to manage who is assigned. Use **Move card** to change the card’s location.
- Use **Bell → Rules** for the board default deadline reminder and desktop alerts. Override the deadline reminder in **Reminders and repeat** on the card. Deadline reminders are checked while the board is open.


## Link cards and show what is ready

On a card, expand **Linked cards**. Choose **Blocked by this card** and search for the prerequisite by title or list. The board and Timeline mark the task as blocked until its active prerequisites are complete. **Ready to work** shows unfinished cards with no active unfinished blockers. **Blocked** shows the remaining unfinished cards with a blocker. An archived prerequisite pauses its blocking effect until restored. Moving a card to another board removes its local links.

Choose **Set parent card**, **Link a subcard**, or **Create subcard** in the same section. Open linked cards from their titles and unlink them at any time. The parent displays completed and total direct subcards. Subcards remain regular cards with independent assignments and due dates.

The board agent receives card links and assignments when you send a board request. Try “Which cards assigned to you are ready?” The MCP inbox also reports blockers and accepts `readyOnly: true`.

## Save a one-click card workflow

Open **Board menu → Workflow rules → Card workflow buttons**. Name a button, then choose a destination list, assignees, a deadline in days, or a saved agent instruction. Use **0** for a deadline today. Open any card to run the first configured workflow beside **Mark complete**. Choose **More workflows** for additional buttons. The agent instruction uses the selected provider and the result appears in the card conversation.


## Project overview, agent queue, and notes

Open **Board menu → Project overview** to see deadlines, blockers, and ready cards. Select a card name to open it. An upcoming dated route stop or a linked repository’s latest local commit appears when available.

**Board menu → Agent work queue** shows unfinished cards assigned to the agent. **Start** opens an editable brief and **Send instruction** sends it to your selected provider. Blocked cards stay in the queue until their blockers are complete. **Waiting for you** means there is a reply to review. Use **Follow up** to send another instruction. Replies remain in card comments.

Select the **Project notes** icon in the board header or open it from the board menu. Select **New note** for a separate meeting note, decision, or set of links. Use **Search notes** to find notes by title or content. **Write** has Markdown formatting controls and **Preview** shows the result. Changes save automatically. Existing single-note boards open with their old text as the first note. Notebook pages stay local and are included in Kanri board exports and recovery snapshots.

The **Linked cards** shortcut at the top of a card opens its relationship section. A parent card also shows its subcard progress on the board. Select that progress badge to open its links.

## Board menu

Open the three-dot button in the board toolbar. **Views and planning** includes Timeline, Project notes, and Git history. **Cards and workflows** includes Bulk move, Card templates, Custom fields, and Archive. **Activity and recovery** contains Activity log, Board recovery, Undo, and Redo. **Board settings** contains appearance, map visibility, pinning, duplication, and export.

On smaller windows, scroll inside the menu. Use the arrow keys to navigate, Enter to select, and Escape to close. To browse snapshots across boards, open **Settings → Board recovery**.

## Find anything, undo, and recover a board

- Open Find anything with Ctrl+K (or Command+K) or the sidebar magnifier. Search cards, boards, and saved searches. Switch the current board to Calendar, Table, Map, or Ready to work.
- Use Ctrl+Z and Ctrl+Shift+Z (or the Undo and Redo items in the board menu) for supported changes such as moving cards within a board, marking a card complete, archiving, changing time blocks, and local agent batches. Undo is session-scoped and can reset after an intervening edit or Trello sync.
- Board recovery keeps local versions of changed boards at five-minute intervals, with checkpoints before imports that replace existing data, Trello changes, agent edits, and board deletion. Unchanged versions are skipped. History is capped at 30 days, 100 snapshots, and 20 MiB across the workspace. Snapshots refer to existing local files. Open **Board recovery** in a board menu or find versions of all boards in **Settings → Board recovery**. Choose a version, expand a list to inspect its cards, then choose **Restore as copy**.
- In the card editor, expand Calendar time block to set a start and end date and time. Calendar shows the block and its time range alongside due dates. The board’s iCal export includes the scheduled start and end.
