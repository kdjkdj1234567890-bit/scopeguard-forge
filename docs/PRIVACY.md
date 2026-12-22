# Privacy and data handling — ScopeGuard AI

ScopeGuard AI is a Forge app for Jira Cloud. It runs entirely on Atlassian's Forge
platform, and no data leaves the Atlassian site it is installed on.

## What the app stores

All app state lives in Forge Key-Value Storage (`@forge/kvs`), scoped to the
installation and the site:

| Key | Contents |
| --- | --- |
| `sow#{PROJECT}` | The scope baseline you paste (deliverables, exclusions, rate card, assumptions). |
| `det#{PROJECT}#{ISSUE}` | The latest scope analysis for one issue: issue key, issue summary, the request text the verdict was based on, verdict, evidence, estimate and decision, plus a short verdict history. |
| `cfg#{PROJECT}` | Per-project automation switches (auto-label, internal note). |

No other storage is used. There is no external database, no external API call and
no egress: the manifest declares only `read:jira-work`, `write:jira-work` and
`storage:app`.

## Personal data

- The app does not copy data outside Atlassian and does not send email.
- The app does not maintain its own user records. Issue text (which may mention
  people) stays in Forge storage on your site, exactly as it does in Jira.
- Jira writes happen only when they are part of the requested behaviour: the
  `scope-creep` label on out-of-scope issues (can be switched off on the
  project page), an internal note (off by default), or a change request comment
  posted when a user presses **Post CR as Jira comment**.

## Access model

- The issue panel and project page resolvers run in the context of the signed-in
  Jira user.
- Product-event triggers and the Rovo actions / MCP tools run as the app with
  the scopes above.

## Deleting data

Uninstalling the app removes its Forge storage. A detection is also overwritten
when the issue is re-analysed or deleted from the project page's data by
uninstalling the app.
