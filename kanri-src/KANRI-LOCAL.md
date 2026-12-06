# Kanri local user guide

## Plan a board and choose a background

Open **Home → Plan with AI**. Describe the project, revise the draft in chat or directly in the preview, and select **Create board** when ready. The agent may ask follow-up questions before drafting. Scroll the conversation independently, or select **Jump to latest** to return to the newest reply. Expand **Board options** to link Git or choose a local image.

**Settings → Connections** shows the local MCP configuration and lets you choose Local Codex, OpenAI API, or Claude API. For a direct provider, enter a supported model ID and save the API key to the Linux keyring.

## View Git history

In **Plan with AI**, expand **Board options**, then use **Git repository** and select **Add a Git history view**. You can set this up before sending your first message. The same option is available in **New board**. Choose the top-level folder of a local repository, or link it later from **Board menu → Git history**. **Open in Git history** makes this the first view when you open that board. You can change these options under **Repository settings** in Git history.

The local, read-only view requires Git on your computer. It shows commits, merges, branches, tags, and already fetched remote-tracking branches. Select a commit to see its message and changed files. Use **Refresh** after Git activity and **Load older commits** to see more history. Kanri displays up to 2,000 commits. Push events, pull requests, and forks require a hosting service connection.

## Plan places on a map

Enable **Add a Map view** from New Board or **Plan with AI → Board options**, or choose **Board menu → Enable Map view** on an existing board. In **Map**, select **Add place**, search a place name or address, choose a result, and select **Save place**. You can also click the map or use **Enter coordinates**. Open an individual card and expand **Places on map** to search and pin a place to that card. Use **Show on map** to jump to the pin. You can filter pins by list, open the linked card, or open **Directions** in Google Maps with the pin already set as the destination.

Pins are saved with the board. The basemap loads from OpenFreeMap when you open Map. Place search sends the query to Photon. Your list of places remains available offline. **Hide Map view** preserves the pins.

## Plan a multi-stop route

Open **Map → Plan route**, give the itinerary a name, and use **Add a stop** to pick an existing pin or search for a place. Move stops up or down to set the order. Choose **Driving** or **Walking** and select **Calculate route** to draw the route and see estimated distance and time for each leg. Kanri sends the stop coordinates to the FOSSGIS routing service when you calculate. Calculations require internet access and do not require an API key.

Use **Save itinerary** to keep the route on the board, then reopen it from **Saved itineraries**. If you want tasks for the trip, expand **Create cards**, choose a destination list, and confirm the preview. Kanri adds one card per stop that does not already have a linked card. Saved itineraries and previously calculated estimates remain available offline.

## Ask the agent

Open a card and expand **Comments**. Type `@` or click **@ Mention**. Pick the agent, write a request, and select **Send**. Kanri sends the request, card text, and recent comments to the selected agent provider. The comment shows whether the agent is awaiting a reply, replied, or failed.

Try one of these requests:

- `@ChatGPT Review this card and write a three-step plan.`
- `@ChatGPT Create a card titled Review the plan in To do.`
- `@ChatGPT Move this card to Done.`
- `@ChatGPT Mark this card complete.`
- `@ChatGPT Mark all fishing cards complete and move them to Done.`

You can ask the agent to create a set of cards from a plan. If you skip the destination, it uses an available To do, Todo, or Inbox list.

Bulk requests include titles and list locations for up to 100 active cards on the current board.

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
- **Today & search** opens from Home or the board menu. It includes Quick Capture, due dates across boards, saved searches, and assignee filters.
- On a card, use **Description** for rich text, pasted images, and local attachments. Add named checklists or use **To card** to promote an item. **Assignees** and **Move card** let you change ownership and location.
- Use **Bell → Rules** for the board default deadline reminder and desktop alerts. Override the deadline reminder in **Reminders and repeat** on the card. Deadline reminders are checked while the board is open.
