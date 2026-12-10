# Link Brewlane and Trello

Brewlane is a fork of [Kanri](https://github.com/trobonox/kanri), originally created by Trobonox with contributions from the Kanri community.

## Connect your account

1. Open [Trello App Admin](https://trello.com/apps/admin), select an app you control with **Trello Auth**, and generate its API key. [Atlassian’s API key guide](https://support.atlassian.com/trello/docs/getting-started-with-trello-rest-api/)
2. For browser approval on macOS or Linux, add `http://127.0.0.1:8765` to **Allowed Origins** in Trello Auth.
3. In Kanri, open **Home → Trello projects**, enter the API key, and select **Connect to Trello**. Sign in to Trello and approve read and write access. Kanri saves the connection locally.
4. Choose a Trello board and select **Create linked Brewlane project**. Kanri reads the board into a separate local project. If that board is already linked, select **Open linked project**.

If browser approval reports an invalid return URL, check that the allowed origin is saved on the app that issued the key. You can also generate a read/write token in Trello and enter it under **Home → Trello projects → Use an existing API token**. This option also works on Windows. Keep tokens out of chats, screenshots, and commits. [Atlassian’s token guide](https://developer.atlassian.com/cloud/trello/guides/rest-api/authorization/)

## Publish a Brewlane project as a new board

Inside an unlinked Kanri project, open **Trello**, enter a board name, choose a workspace, and select **Create and sync new Trello board**. Kanri creates a private board for the project. To bring in an existing Trello board, use the board picker on Home.

Inside a linked project, **Trello → Disconnect** stops sync for that project. The local project and Trello board both remain available. Your account connection is shared across linked projects.

## Use two-way sync

Keep the linked project open and online. Kanri starts syncing shortly after local edits and checks Trello for updates every 30 seconds. **Trello → Sync now** checks immediately and refreshes comment history.

| Area | What syncs |
| --- | --- |
| Boards, lists, and cards | Board names, lists, cards, order, moves, and archives. Kanri displays supported Trello backgrounds. Choose a preset color under **Trello → Board settings**. |
| Card details | Titles, standard Markdown formatting, tags, priorities, start and due dates, and completion. Priority uses a dedicated Trello label, for example `Kanri priority: high`. |
| Team | Card assignees and checklist item assignees. Use **Assignees → Trello team** on a card. Profile photos appear on board cards, with initials when a photo is unavailable. |
| Checklists and custom fields | Checklist names, items, completion, item due dates, and supported custom field values. Custom fields support text, numbers, dates, checkboxes, and existing Trello dropdowns. Trello plan and permissions still apply. |
| Attachments and covers | Image files, other file attachments, and links. Open **Attachments** for thumbnails and click one for the full file. Use **Set cover** next to an image and **Clear Trello cover** to remove the cover. Private inline images can appear as separate attachments. |
| Comments | Regular card comments and edits to your own comments. Kanri agent conversations stay local. |

When the same field changes in both apps, open **Trello → Needs attention**, choose the value to keep, and select **Apply choices**. Independent changes can continue syncing. Kanri verifies the Trello result after changing team assignments.

## Review removals and share Kanri project data

- Use **Delete in both apps** on a supported card, attachment, or your own comment and confirm. Use archive for lists. Items that disappear from the linked Trello board appear under **Missing from Trello** for review before you remove a local copy.
- Under **Trello → Board settings**, enable **Share map pins, routes, and Kanri workflow settings through this Trello board** to exchange those settings with other Kanri clients. Anyone with access to the board can read the stored data. This setting stores Kanri data in the Trello board description. Native Trello automation rules are managed in Trello. [Atlassian’s automation API answer](https://community.atlassian.com/forums/discussion/3030736/how-do-i-get-or-set-automation-rules-using-the-api)

The local **Board menu → Archive** removes archived local copies after 30 days or on confirmed permanent deletion. To permanently delete a synced card from both apps, use the separate Trello delete action in the card editor.
