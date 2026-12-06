# Kanri Pavlos Version

A customized, offline-first Kanban desktop app based on Kanri 0.8.2. Boards live on your computer. AI features, the optional MCP connector, and your local Git history can be used independently.

## What’s included

- Kanban, table, calendar, and timeline views, with search, saved searches, quick capture, and bulk moves.
- Rich card descriptions, attachments, colored tags, checklists, due dates, priorities, and assignees.
- Workflow rules, a board activity log, deadline and agent-reply notifications, and optional list celebrations.
- An AI Board Designer with editable lists and cards, plus local background images.
- A read-only Git graph for commits, branches, merges, and tags in a linked local repository.
- Card mentions, Markdown replies, Local Codex and direct OpenAI or Claude API connections, and a separate local MCP server.

## Get started

This repository contains source code. Start with the [Ubuntu build and installation guide](docs/BUILD.md), then open the app and create or import a board. See [the user guide](kanri-src/KANRI-LOCAL.md) for board tools and AI workflows, and [the connection guide](docs/CONNECTIONS.md) for provider and MCP setup.

## Repository layout

| Directory | Contents |
| --- | --- |
| [kanri-src](kanri-src) | Nuxt and Vue interface, Rust and Tauri backend, and original upstream documentation |
| [kanri-mcp](kanri-mcp) | Local Node.js MCP server and dependency lockfile |
| [docs](docs) | Build, setup, and troubleshooting guides |

## Credits and license

Based on [Kanri by Trobonox and contributors](https://github.com/trobonox/kanri). The app source retains the upstream [GPL-3.0 license](kanri-src/LICENSE), notices, and third-party license information in the application.
