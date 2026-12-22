# ScopeGuard AI

**Scope creep detection, effort estimation and change-request drafting for Jira — inside the issue where the request arrives.**

Built for [Codegeist 2026](https://codegeist2026.devpost.com/) on Atlassian Forge.
Category: **Apps for Software Teams**. Bonus prizes: **Best Agents (Rovo)** · **Best app with Atlassian MCP**.

- **App ID:** `ari:cloud:ecosystem::app/c66053cc-c0b5-4f35-a27b-a5490c2801f9`
- **Install (sharing link):** https://developer.atlassian.com/console/install/c66053cc-c0b5-4f35-a27b-a5490c2801f9?signature=AYABeN94Pg5M5U3ljiaDaKq0nr0AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBnE6NFW3OKv%2FMjcMs9lP0EAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOCPavY1rxt3KqbShwIBEIA7YfOFpCfr3jC3AAWsk3vcGISRJppzjFqibp4IeMiS4nNa7YECYrzTCQSFK2P0RGC%2BtpdrewCCNOEeXM4AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHLwl2ASsMgrSy%2FBGywKDxjAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMg25rwSUzSn34ZLHKAgEQgDtI%2BWdJDv5brei4ci8zApQ6ThRD0dMHsbvLsdAy1LAVjhDDCYpbWYDcVV9F5mRX5Zzhd2aLRPxTg9pRwQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAeEansp1eS%2F70EHTZyoCQjgAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy1ab07XG4lPLEg2zUCARCAOx7bE4wpEmdMbKxLEPnSPm4emhbCz9URHFcjYgemxVSiZNbVrug%2BxAD1mZ5sAdxLTFlB42DLyePqBKEwAgAAAAAMAAAQAAAAAAAAAAAAAAAAALa55n1aXzn%2BlJfuxjygVzT%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJKzft3UeTROO%2Folon6w9Nw6IOmzJcYFWkShC6Cg%2FmJAUeAXuxYifRyPCWAkQVfVoq3OXsyZ1uyI6Q%2F4ZbLwpnzlNo%3D&product=jira
- **Demo video (public, 4:21):** https://youtu.be/TVRIQxOAnac
- **Demo environment:** https://scopeguardai.atlassian.net/jira/software/projects/ACME/apps/c66053cc-c0b5-4f35-a27b-a5490c2801f9/b8f24723-1734-4d4d-81fa-ce76229ddd3b
- **Privacy:** [docs/PRIVACY.md](docs/PRIVACY.md)

---

## The problem

Agencies and IT outsourcing teams sell fixed-price or milestone work against a
statement of work (SOW). Then the client asks for "just three more reports" in a
comment, a developer picks it up, and nobody opens the contract. By delivery the
team has spent 200 unbilled hours and the relationship is too fragile to
retro-bill. Scope creep is not a contract problem, it is a **timing** problem:
the decision has to happen in the Jira issue, at the moment the request arrives,
with a number attached.

ScopeGuard does exactly that:

1. **Detects** whether a request falls outside the signed SOW, and shows the
   evidence (which deliverable, which exclusion clause, which change type).
2. **Prices** the extra work in hours and money using the SOW rate card.
3. **Drafts** the two documents a delivery lead needs: a polite client email and
   a formal change request — in one click, with the same numbers.
4. **Watches** the project: every new issue and comment is checked by a Forge
   trigger, and a project dashboard accumulates the money at risk.

## What it looks like

```
Jira issue panel                          Jira project page
┌────────────────────────────────┐        ┌──────────────────────────────────────┐
│ Scope check  [Out of scope] 88%│        │ Scope risk: High      62 / 100        │
│ New system integration         │        │ ████████████████░░░░                  │
│ 44 h · $3,740 · 2.5 days       │        │ At risk $26,030 · 298 h · 9 open      │
│ Why • hits exclusion X2 (ERP)  │        │ Trend ▁▂▃▅▂▇█  Recovered $2,040       │
│ [Re-analyse] [Draft email + CR]│        │ Where the risk comes from             │
│ Decision [Approve][Concede][No]│        │  Integration      2 items · $6,460    │
└────────────────────────────────┘        │  Data migration   1 item  · $5,780    │
                                          │ ACME-174 · Out of scope · 68 h · $5,780│
                                          └──────────────────────────────────────┘
```

## How it works

```
Jira issue / comment
        │
        ▼
┌───────────────────┐   ┌──────────────────┐   ┌───────────────────┐
│ text.js           │──▶│ analyze.js       │──▶│ estimate.js       │
│ canonical tokens, │   │ coverage × IDF   │   │ effort table ×    │
│ synonyms, stems   │   │ exclusion match  │   │ quantity × scope  │
│ phrase overlap    │   │ revision/warranty│   │ wideners, anchor  │
└───────────────────┘   │ verdict+evidence │   └───────────────────┘
                        └────────┬─────────┘
                                 ▼
                 ┌───────────────┴────────────────┐
                 ▼                                ▼
        documents.js                      risk.js
        client email + CR                 project exposure,
        (Markdown → ADF)                  band, drivers, trend
```

The engine is deterministic and explainable on purpose: a delivery manager has
to defend the verdict in front of a client, so every number comes with the SOW
line it was derived from. No LLM is required to use the app; the Rovo agent and
the MCP tools wrap the same engine, so chat answers can never disagree with the
dashboard.

## Forge modules used

| Module | Key | What it does |
| --- | --- | --- |
| `jira:issuePanel` (UI Kit, `render: native`) | `scopeguard-issue-panel` | Verdict, evidence, estimate, decision buttons, what-if checker, CR draft |
| `jira:projectPage` (UI Kit, `render: native`) | `scopeguard-project-page` | Risk dashboard, drivers, detections, SOW editor, demo seeding, automation settings |
| `trigger` | `scopeguard-issue-trigger` | `avi:jira:created:issue`, `avi:jira:updated:issue` → automatic analysis |
| `trigger` | `scopeguard-comment-trigger` | `avi:jira:created:comment` → client comments are checked too |
| `action` × 4 | `analyze-scope-request`, `list-scope-risks`, `draft-change-request`, `record-scope-decision` | Rovo tools |
| `rovo:agent` | `scopeguard-agent` | “Is ACME-142 in scope?” answered in Rovo chat with the real numbers |
| `rovo:skill` (Preview) | `scope-creep-triage` | Playbook: how to triage, what to say for each verdict, what never to claim |
| `rovo:mcp` | `scopeguard-mcp` | Same four tools exposed to Claude/Cursor via `https://mcp.atlassian.com/forge/<appId>` |
| `@forge/kvs` | — | SOW baseline, detections per issue, per-project automation config |

Scopes: `read:jira-work`, `write:jira-work` (label + comment), `storage:app`.
No external egress, no third-party API, no data leaves the Atlassian site.

## Quick start (about 5 minutes)

Prerequisites: Node.js 20+ and a free Atlassian developer site.

```bash
npm install -g @forge/cli
forge login                       # email + API token

cd scopeguard-forge
# The manifest already carries this app's registered id. To build your own
# copy, delete the `id:` line under `app:` and run `forge register` instead.
forge deploy
forge install --site <your-site>.atlassian.net
```

Then, in Jira:

1. Open any project → **ScopeGuard Risk** (project page) → **Load demo project
   (1 click)**. That seeds a realistic 7-deliverable SOW and 14 analysed change
   requests ($26,030 at risk, 9 open change requests).
2. Open any issue → click the **View app actions** icon under the summary →
   **ScopeGuard AI**. Jira adds a `jira:issuePanel` to a work item when you
   pick it from that menu (one time per issue) → **Analyse this issue**.
3. Press **Draft client email + CR** on an out-of-scope issue to see both
   documents generated from the stored analysis, then **Post CR as Jira
   comment**.

To use your own contract instead: project page → **Update SOW** → paste the
scope section (see [`samples/acme-sow.txt`](samples/acme-sow.txt) for the format)
→ **Preview parsed SOW** → **Save as baseline**.

## Tests

```bash
npm test
```

74 tests, no network, no Atlassian login:

- `test/engine.test.js` — tokenizer, SOW parser, classifier, estimator
- `test/analyze.test.js` — verdicts on 14 realistic requests, determinism, edge cases
- `test/documents.test.js` — email/CR content, Markdown → ADF conversion
- `test/risk.test.js` — exposure aggregation, bands, decisions, trend window
- `test/service.test.js` — storage-backed flows with an in-memory `@forge/kvs`
- `test/manifest.test.js` — manifest references, resource paths, rovo wiring,
  skill frontmatter, JSX syntax, component imports

The manifest also validates cleanly against Atlassian's own schema
(`@forge/manifest` 13.9.1, the validator the Forge CLI uses): zero messages.

## Design decisions worth knowing

- **Evidence over opinion.** A verdict always carries the matched deliverable or
  the fired exclusion, plus the coverage percentage. Low-confidence results are
  reported as *Likely* out of scope or *Needs clarification* instead of being
  upgraded to a fake certainty.
- **Included revisions are respected.** "Another round of design changes" is
  *in scope* while the SOW still has revision rounds left, and becomes a change
  request when they are used up.
- **Warranty defects are not billable.** A bug in delivered work inside the
  warranty window is in scope, so the app does not train teams to over-bill.
- **Nothing is sent automatically.** The email and the CR are drafts; a human
  copies them. The trigger can post an *internal* note and a label, and both are
  off/on switches per project.
- **Extensions are caught.** "3 more reports" on top of "4 standard reports"
  is flagged as an extension even though the words match the SOW.

## Repository layout

```
manifest.yml                 Forge manifest (modules, resources, scopes)
src/index.js                 UI resolvers (issue panel + project page)
src/triggers.js              product-event handlers (auto detection)
src/actions.js               Rovo actions / MCP tools
src/lib/service.js           shared application service layer
src/lib/store.js             @forge/kvs storage (SOW, detections, config)
src/lib/jira.js              Jira REST helpers
src/lib/adf.js               ADF ↔ text
src/lib/engine/              the detection engine (pure, tested)
src/frontend/                UI Kit 2 React app (one bundle, two modules)
skills/scope-creep-triage/   Rovo skill (SKILL.md)
static/                      icon + agent prompt
test/                        node:test suites
docs/                        architecture, demo script, submission checklist
```

## Limitations and next steps

- The matcher is English-first. Non-English SOW text should be normalised to
  English before pasting (documented in the skill playbook).
- Estimates are heuristics anchored to the SOW, not a learned model. The range
  is deliberately wide.
- Teamwork Graph integration is not implemented; the risk aggregate uses the
  app's own detections. That is the obvious next module (`rovo:agentConnector`).
- `app.rovo` metadata (required by Atlassian from 2027-01-05) is prepared and
  commented in `manifest.yml`; the current Forge CLI schema still rejects the
  field, so it is enabled with one paste after the CLI update.

## License

MIT — see [LICENSE](LICENSE).
