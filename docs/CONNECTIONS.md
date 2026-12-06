# Agent and MCP connections

Open **Settings → Connections** to select the provider for AI Board Designer and card mentions. Regular board editing and Git history work offline without provider configuration.

| Provider | Setup |
| --- | --- |
| Local Codex | Install and sign in to the Codex CLI. Kanri uses the signed-in CLI for structured replies. |
| OpenAI API | Enter a supported model ID and save an OpenAI API key in Connections. |
| Claude API | Enter a supported model ID and save an Anthropic API key in Connections. |

On Linux the direct API providers require Python 3, PyGObject, the Secret Service typelib and an unlocked desktop Secret Service keyring. On Ubuntu install `python3-gi` and `gir1.2-secret-1` if needed. Requests use `curl`. API keys should be entered through Connections and are stored in the keyring. The selected provider receives the planner conversation and draft, or the relevant card context and mention.

## Local MCP server

From the repository root, install the connector where the app’s Settings looks for it:

```bash
connector="$HOME/.local/share/kanri-install/mcp"
mkdir -p "$connector"
cp kanri-mcp/server.mjs kanri-mcp/package.json kanri-mcp/package-lock.json "$connector/"
npm ci --omit=dev --prefix "$connector"
```

Open **Settings → Connections** and copy the MCP configuration to your client. The transport is stdio. The command is `node` and its argument is the absolute path to `server.mjs`. Restart the client, then call `list_boards` to confirm that the connection works. Set `KANRI_STORE_PATH` in the MCP client environment only if the app uses a different data file. The default on Linux is `${XDG_DATA_HOME:-$HOME/.local/share}/tech.trobonox.kanri/.kanri.dat`.

Connect only clients you trust with this workspace. The connector can read local boards and enqueue changes. Keep the relevant board open in Kanri to process queued jobs. Use `get_card_job` to check a job, and reuse its request ID when retrying the same operation.

## Troubleshooting

- **Agent unavailable** — test the selected provider in Connections. Check Codex sign-in or verify the model ID, API credentials, and unlocked keyring.
- **No MCP boards** — confirm that the client launches the intended copy of the connector and points at the same store file as Kanri.
- **Queued card move** — open the source board and check that the card is assigned to the agent.
- **Git view is empty** — choose the repository’s top-level folder and confirm with `git log --all`. Use Refresh after local Git activity. Local Git history shows commits and existing remote-tracking refs. Push events, forks, and pull requests need a hosting-service integration.
