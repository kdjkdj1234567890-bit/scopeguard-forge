# Architecture

ScopeGuard is a single Forge app with two UI surfaces, two product-event
triggers, four Rovo actions, one Rovo agent, one skill and one MCP server. All of
them sit on the same deterministic engine, so the verdict in chat, in the panel
and on the dashboard cannot diverge.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Jira Cloud                                                               │
│                                                                          │
│  ┌──────────────────┐   ┌───────────────────┐   ┌────────────────────┐   │
│  │ jira:issuePanel  │   │ jira:projectPage  │   │ product events     │   │
│  │ (UI Kit bundle)  │   │ (same bundle)     │   │ issue/comment      │   │
│  └────────┬─────────┘   └─────────┬─────────┘   └─────────┬──────────┘   │
└───────────┼───────────────────────┼───────────────────────┼──────────────┘
            │ bridge.invoke         │                       │
            ▼                       ▼                       ▼
      ┌──────────────────────────────────────────────────────────┐
      │ src/index.js (resolvers)        src/triggers.js          │
      │ getPanelData / analyzeIssue /   onIssueEvent /           │
      │ getDashboard / saveSow / …      onCommentEvent           │
      └───────────────────────────┬──────────────────────────────┘
                                  ▼
      ┌──────────────────────────────────────────────────────────┐
      │ src/lib/service.js   analyzeAndStore, buildDashboard,    │
      │ seedDemoProject, generateDocuments, saveSowFromText      │
      └───────┬───────────────────┬──────────────────┬───────────┘
              ▼                   ▼                  ▼
      ┌───────────────┐   ┌──────────────┐   ┌──────────────────┐
      │ engine/       │   │ store.js     │   │ jira.js          │
      │ analyze       │   │ @forge/kvs   │   │ REST v3 asApp    │
      │ estimate      │   │ sow# det# cfg#│  │ issue, comment,  │
      │ documents     │   │              │   │ label            │
      │ risk, sow     │   └──────────────┘   └──────────────────┘
      └───────────────┘
              ▲
              │ same functions
      ┌───────┴──────────────────────────────────────────────────┐
      │ src/actions.js → rovo:agent · rovo:skill · rovo:mcp      │
      └──────────────────────────────────────────────────────────┘
```

## 1. Detection engine (`src/lib/engine`)

### Tokenisation (`text.js`)

Lower-casing, punctuation stripping, light stemming, and a synonym map that
collapses business vocabulary into concepts: `SSO / sign-in / SAML → auth`,
`API / webhook / sync → integration`, `iOS / Android / app → mobileapp`,
`GDPR / SOC2 / WCAG / audit → compliance`. Collapsing is what makes
"add Okta single sign-on" match an SOW that says "authentication".

Multi-word phrases (`single sign-on`, `change request`, `page speed`) are
rewritten before word-level synonyms run.

### Matching (`analyze.js`)

1. **Corpus IDF.** All deliverable and exclusion texts of the project form a
   small corpus. A token that appears everywhere (e.g. "client") carries little
   weight; a rare token ("stripe", "sap") carries a lot.
2. **Coverage.** For each deliverable, `Σ idf(matched) / Σ idf(request tokens)`.
   This answers "how much of what the client asked for already exists in this
   line item", which is the question a contract asks.
3. **Phrase bonus.** Shared bigrams add up to 0.25, so "checkout flow" counts
   more than the two words apart.
4. **Keyword bonus.** Operator-curated keywords on a deliverable add up to 0.12.
5. **Exclusion scoring.** Keyword hits (excluding generic concepts such as
   *content* or *support*) plus document coverage, weighted 60/40. A single
   specific hit is enough to flag an exclusion.
6. **Verdict.** Ordered rules, first match wins:

   | Condition | Verdict | Confidence |
   | --- | --- | --- |
   | fewer than 4 tokens and no exclusion | `UNCLEAR` | 0.35 |
   | revision request, rounds remaining, score ≥ 0.2 | `IN_SCOPE` | 0.60–0.90 |
   | defect inside the warranty window | `IN_SCOPE` | 0.75 |
   | exclusion hit and score < 0.5 | `OUT_OF_SCOPE` | 0.82–0.96 |
   | exclusion hit and score ≥ 0.5 | `LIKELY_OUT_OF_SCOPE` | 0.70 |
   | extension cue ("additional", "3 more") and score ≥ 0.35 | `LIKELY_OUT_OF_SCOPE` | 0.60–0.85 |
   | score ≥ 0.60 | `IN_SCOPE` | 0.55–0.95 |
   | score ≥ 0.35 | `LIKELY_OUT_OF_SCOPE` | 0.50–0.78 |
   | otherwise | `OUT_OF_SCOPE` | 0.70–0.92 |

   The order encodes the commercial rules that matter most: an explicit
   exclusion beats a fuzzy similarity, an unused revision round is free, and a
   warranty defect is never billable.

### Estimation (`estimate.js`)

`base[changeType] + Σ(perUnit × quantity) × 0.75 + wideners`, then anchored so a
change can never exceed 1.8× the effort of the closest SOW line item. Wideners
are the phrases that quietly double a job: *all/every/entire* (×1.35),
*multiple/various* (×1.2), *enterprise* (×1.3), *legacy* (×1.25), *custom*
(×1.2), *ASAP* (×1.15). Output is a range (×0.8 to ×1.35), a role rate from the
SOW rate card, and a schedule impact assuming 80 billable hours per week.

Every line of the calculation is returned in `breakdown`, and the UI/CR show it.

### Documents (`documents.js`)

One analysis object feeds both the client email and the change request, so the
price in the email and the price in the CR are the same object. The email is
written to keep the relationship: it thanks the client, names the SOW line,
states the impact, offers three options (approve / defer / swap), and asks for an
explicit "approved". The CR has numbered sections, the effort breakdown, the
assumptions from the SOW, and a signature block.

Jira Cloud REST v3 comments require ADF, so the package ships a small Markdown →
ADF converter (headings, bullet and ordered lists, code blocks, `**bold**`,
`_em_`, `` `code` ``) with tests.

### Risk (`risk.js`)

Exposure counts only **open, billable** detections. Approved changes are
recovered money, concessions are margin leakage, declined items are closed. The
index weights exposure against the planned contract value (70%), volume of open
items (20%) and average confidence (10%), and is capped at 100.

## 2. Storage (`store.js`)

Forge KVS with hierarchical keys:

| Key | Value |
| --- | --- |
| `sow#{PROJECT}` | SOW baseline (deliverables, exclusions, rate card, version) |
| `det#{PROJECT}#{ISSUE}` | latest analysis for one issue, with `history[]` |
| `cfg#{PROJECT}` | automation switches (`autoLabel`, `autoComment`, threshold, label) |

Keying detections by issue means re-analysis overwrites instead of duplicating;
the previous verdict is pushed into `history` when the input hash changes. That
hash also stops the trigger from looping when it writes a label.

## 3. Triggers (`triggers.js`)

`avi:jira:created:issue`, `avi:jira:updated:issue`, `avi:jira:created:comment`.
Each event is checked against the SOW of its project, and the result is stored.
Optional side effects, per project:

- add the `scope-creep` label (default on),
- post an **internal** note when an issue is `OUT_OF_SCOPE` with confidence ≥ 80%
  (default off).

The client-facing email is never sent by the app.

## 4. Rovo surface (`actions.js`)

Four action modules, each a thin wrapper over the service layer:

| Action | Verb | Tool behaviour |
| --- | --- | --- |
| `analyze-scope-request` | GET | verdict + evidence + estimate for one request |
| `list-scope-risks` | GET | risk band, exposure, drivers, top open items |
| `draft-change-request` | CREATE | email + CR + summary numbers |
| `record-scope-decision` | UPDATE | records a human decision, returns the new exposure |

`rovo:mcp` exposes all four as MCP tools (endpoint
`https://mcp.atlassian.com/forge/<appId>`), `rovo:agent` gives them a role
prompt, and `rovo:skill` adds the `scope-creep-triage` playbook so the agent
knows when to use which tool and what it must never claim (sent emails,
invented prices, guaranteed dates).

## 5. Frontend (`src/frontend`)

One UI Kit 2 bundle serves both modules; `useProductContext()` decides whether to
render the issue panel or the project page. No external state library, no
fetches outside `bridge.invoke`. The dashboard uses text-based risk meters and a
sparkline built from block characters, which keeps the UI within UI Kit
components (no custom CSS, no xcss tokens to break on a design-token update).

## Testing strategy

The engine has no Forge imports, so 64 of the 74 tests run as plain Node. The
service layer is tested with an in-memory implementation of `@forge/kvs` that
honours the same query/cursor contract, which covers seeding, dedup, decisions
and dashboard assembly. `manifest.test.js` checks the things `forge deploy`
would reject: dangling function references, missing resource paths, rovo wiring,
skill frontmatter, JSX syntax and component imports.
