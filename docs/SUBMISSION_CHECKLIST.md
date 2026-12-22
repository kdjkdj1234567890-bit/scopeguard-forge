# Devpost submission checklist (Codegeist 2026)

Deadline: **2026-12-22 12:00 PST = 2026-12-23 05:00 KST**. Judging: 2027-01-05 to
2027-02-03. Winners: around 2027-02-15.

## 1. Before the form: make the app installable

Judges test through an **installation link**, so the app must be deployed and
shared.

```bash
cd scopeguard-forge
npm install
npm install -g @forge/cli      # Node 20+ required
forge login                    # Atlassian email + API token
# manifest.yml has a placeholder app.id; delete that line first, then:
forge register                 # writes your own app id
forge deploy
forge install --site <your-site>.atlassian.net
```

Then create a share link (this is the "Access" field in Devpost):

1. Forge developer console → your app → **Distribution** → **Sharing**.
2. Add the judge email / make it shareable, copy the installation URL.
3. Verify with a private browser window that the link installs cleanly on a site
   where the app is not installed.
4. In the app's Distribution settings, enable **Email access** or list addresses
   as Devpost instructs, so `janet@devpost.com` and the judge accounts can install.

**Prove the first-run experience works with no setup:** a judge who installs must
see something useful in under a minute. That is why the project page has
**Load demo project (1 click)** — 1 SOW + 14 analysed requests.

## 2. Devpost fields

| Field | What to write |
| --- | --- |
| Project name | ScopeGuard AI — scope creep guard for Jira |
| Elevator pitch | Catches scope creep in the Jira issue, prices it from the SOW, and drafts the client email plus change request |
| Category | **Apps for Software Teams** |
| Built with | Atlassian Forge, Jira Cloud REST API v3, UI Kit 2, Forge KVS, Rovo agent, Rovo skill, Atlassian MCP, Node.js 24, React |
| "Try it out" | your installation link + a 3-step test path (below) |
| Video | public YouTube link, under 5 minutes |
| Repository | optional; a public GitHub repo helps the Technological Implementation score |
| Bonus prizes | Best Agents (Rovo), Best app with Atlassian MCP, Best Marketplace published app |

Test path to give judges (paste this into the form):

1. Install the app → open any Jira project → tab **ScopeGuard Risk**.
2. Press **Load demo project (1 click)**. You get a 7-deliverable SOW and 14
   analysed change requests, with $26,030 at risk.
3. Open issue **ACME-151** (or any issue) → **ScopeGuard AI** panel →
   **Analyse this issue** → **Draft client email + CR**.
4. In Rovo chat ask: *"How much scope creep is at risk on project ACME?"*

## 3. Explanation of the technology requirement

> ScopeGuard AI is a Forge app that extends Jira in four ways. A UI Kit issue
> panel (`jira:issuePanel`, `render: native`) shows the verdict for the issue the
> user is looking at; a UI Kit project page (`jira:projectPage`) shows the
> accumulated risk. Two product-event triggers (`avi:jira:created:issue`,
> `avi:jira:updated:issue`, `avi:jira:created:comment`) analyse new work
> automatically. Four Forge actions are exposed through a `rovo:agent`, a
> `rovo:skill` playbook, and a `rovo:mcp` module so the same logic is available in
> Rovo chat and to external MCP clients at
> `https://mcp.atlassian.com/forge/<appId>`. All state lives in Forge KVS
> (`storage:app`); Jira data is read and written with the Jira REST API as the app
> (`read:jira-work`, `write:jira-work`). No external services and no egress.

## 4. Bonus prize write-ups

**Best Agents — Rovo/assignable agents.** The app declares `rovo:agent`
(`scopeguard-agent`) with a role prompt, four actions and a `rovo:skill`
(`scope-creep-triage`). Ask it *"Is ACME-142 in scope for our SOW?"* or *"Draft a
change request for the extra reporting request"*. The skill encodes the triage
playbook: tool-first verdicts, what to say for each of the four verdicts, and what
the agent must never claim (sent emails, invented prices, guaranteed dates).

**Best app with Atlassian MCP.** The `rovo:mcp` module exposes the same four
actions as MCP tools: `analyze-scope-request`, `list-scope-risks`,
`draft-change-request`, `record-scope-decision`. Connect
`https://mcp.atlassian.com/forge/<appId>` to Claude or Cursor, and ask *"how much
scope is at risk on ACME"* from outside Jira. Each tool has typed inputs and
returns structured JSON plus a human-readable `answer`.

**Best Marketplace published app.** ScopeGuard is built to list: `licensing`
ready manifest (add `app.licensing.enabled: true` when listing), no external
egress, no personal data stored beyond issue keys and summaries, an unambiguous
value proposition and a documented demo path. `docs/MARKETPLACE_LISTING.md` has
the listing copy.

*(Teamwork Graph is not claimed: the risk aggregate uses the app's own detections.
Adding `rovo:agentConnector` is the next step and is described in the roadmap.)*

## 5. Pre-submit verification

- [ ] `npm test` → 74 passing
- [ ] manifest validates against Atlassian's schema (0 messages)
- [ ] `forge deploy` succeeds on a clean clone
- [ ] Installation link installs on a site where the app was never installed
- [ ] Demo project loads, dashboard shows non-zero risk
- [ ] Analyse → Draft → Post CR works end to end
- [ ] Rovo chat answers with the same numbers as the dashboard
- [ ] Video is public on YouTube, under 5 minutes, no third-party trademarks/music
- [ ] All submission materials are in English
- [ ] Submission saved as a draft before 2026-12-23 05:00 KST, then submitted

## 6. If something breaks during deploy

| Symptom | Cause | Fix |
| --- | --- | --- |
| `App not found` on deploy | placeholder app id | delete `app.id` line, `forge register` |
| `App is already registered` | id exists but belongs to another app | delete the `id:` line and re-run |
| `Invalid manifest: app should NOT have additional property 'rovo'` | CLI does not support `app.rovo` yet (required only from 2027-01-05) | keep it commented, as shipped |
| UI blank in panel | wrong module key | check `/jira/.../apps/...`, and `forge logs` |
| Triggers not firing | site not upgraded / app not installed per project | `forge install --upgrade`, check `forge logs` |
