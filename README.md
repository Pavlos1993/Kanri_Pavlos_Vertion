# Brewlane

Brewlane is a fork of [Kanri](https://github.com/trobonox/kanri), originally created by Trobonox with contributions from the Kanri community. Brewlane builds on Kanri 0.8.2 as an offline-first Kanban desktop app. Boards live on your computer. AI features, the optional MCP connector, and your local Git history can be used independently.

Open **Help** from the app sidebar for guides to boards, Trello sync, maps, AI, and keyboard shortcuts. The **Support and credits** section links to the original Kanri project resources and Brewlane’s issue tracker.

In **Settings → Theme**, browse board previews for Harbor Glass, Amber Dusk, Moss & Stone, and Rose Paper. The chosen theme applies across Brewlane.

Archived cards and lists can be restored for 30 days under **Board menu → Archive**. **Delete permanently** removes the local copy before then. Trello retains its own copy, and earlier board snapshots follow the separate recovery retention policy.

## Screenshots

Screenshots show the current Brewlane interface with demonstration boards, routes, Git history, and agent replies.

### Home and project board

![Brewlane Home with an aligned board grid and shortcuts for Search cards, Trello projects, and Plan with AI](docs/screenshots/home.webp)

![Project board with view tabs, card priorities, teammate assignment, and project shortcuts](docs/screenshots/kanban-board.png)

### AI Board Designer and board agent

![Planner conversation alongside an editable board draft](docs/screenshots/ai-board-designer.png)

![Board microphone panel with a demonstration card creation request](docs/screenshots/board-agent.webp)

### Maps and Calendar

![Saved coastal route with numbered stops and estimated distance and travel time](docs/screenshots/saved-map-route.webp)

![Calendar with board deadlines and a sample Google Calendar event](docs/screenshots/calendar-ical.webp)

### Git history and Archive

![Local Git commit graph with a merge selected and its changed files visible](docs/screenshots/git-history.png)

![Board Archive with restore and permanent-delete controls](docs/screenshots/archive.webp)

### Themes, connections, and Help

![Settings theme library with named palettes, icons, and miniature boards](docs/screenshots/theme-library.webp)

![Connection settings with the MCP connector, agent provider, and local dictation](docs/screenshots/agent-settings.webp)

![Help with topic navigation and visible credit to the Kanri project](docs/screenshots/help.webp)

## What’s included

- Kanban, table, calendar, and timeline views, with a Ctrl+K command palette and a dedicated screen for searching and filtering cards across boards. Save frequently used searches and filters.
- Undo and redo for supported board edits and agent batches, plus local snapshots you can preview and restore as separate boards. The board menu groups these tools and scrolls inside smaller windows.
- Rich card descriptions, attachments, colored tags, checklists, due dates, priorities, and assignees.
- Two-way Trello sync with named connections and an account-specific board picker on Home. Each linked project keeps its original connection and syncs while open. You can also create a new private Trello board from a Brewlane project.
- Trello team avatars, image previews on board cards and inside cards, synced covers, comments, custom fields, and checklist item assignments and dates.
- Workflow rules, a board activity log, deadline and agent-reply notifications, and optional list celebrations.
- An AI Board Designer with editable drafts, long briefs, PDF and spreadsheet references, visual image input, and local board backgrounds.
- A read-only Git graph for commits, branches, merges, and tags in a linked local repository.
- Board-wide agent chat with local voice dictation, card and list editing, map pins, Markdown replies, and notifications. Card mentions are also available.
- Local Codex, direct OpenAI or Claude API connections, and a separate local MCP server.
- Optional maps with place search, saved multi-stop routes, date-based weather forecasts on map pins and cards, downloadable areas, and satellite and Greece aerial styles. The route planner supports trip timing, GPX import and export, and a trip PDF with saved routes, distances, notes, links, and available forecasts.
- Calendar time blocks with start and end pickers, read-only Google Calendar iCal feeds, iCal export, and a portrait checklist PDF from Table.
- Linked subcards and dependencies, with progress badges, Ready to work and Blocked filters, and configurable workflow buttons.
- A project overview, a local notebook with multiple searchable Markdown notes, and an agent work queue for reviewing and starting assigned work. Use the Notes toolbar shortcut or pin other project views from the board menu.

## Get started

This repository contains source code. Build and install Brewlane using the [Ubuntu or Apple silicon macOS instructions](docs/BUILD.md). Open the app and create or import a board.

- [Brewlane user guide](kanri-src/KANRI-LOCAL.md) covers board tools, maps, and AI workflows.
- [Trello sync guide](docs/TRELLO.md) covers account setup, linked projects, supported fields, and conflict resolution.
- [Agent and MCP connection guide](docs/CONNECTIONS.md) covers provider setup and local tools.

In **Import & Export**, choose **Import from Brewlane / Kanri** to open a full backup or individual board JSON file. New backup and board export filenames use the Brewlane name.

## Repository layout

| Directory | Contents |
| --- | --- |
| [kanri-src](kanri-src) | Nuxt and Vue interface, Rust and Tauri backend, and original upstream documentation |
| [kanri-mcp](kanri-mcp) | Local Node.js MCP server and dependency lockfile |
| [docs](docs) | Build, setup, and troubleshooting guides |

## Credits and license

Thanks to Trobonox and the Kanri contributors for creating and maintaining the original app. Brewlane retains Kanri’s [GPL-3.0 license](kanri-src/LICENSE), upstream copyright notices, and third-party license information. Brewlane releases and documentation should identify it as a fork and credit Trobonox and the Kanri contributors.
