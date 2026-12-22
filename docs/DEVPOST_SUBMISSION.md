# Devpost submission — copy-paste fields

Everything below is English and ready to paste into the Codegeist 2026 form.
Replace `<...>` placeholders before submitting.

---

## Project name

ScopeGuard AI — scope creep guard for Jira

## Elevator pitch (max 200 chars)

ScopeGuard catches scope creep inside the Jira issue, prices the extra work from your SOW, and drafts the client email and the change request in one click.

## Category

Apps for Software Teams

## Built with

Atlassian Forge, Jira Cloud REST API v3, UI Kit 2, Forge KVS, Rovo agent, Rovo skill, Atlassian MCP, Node.js 24, React

## "Try it out" links and instructions

- **Installation link (sharing link):** https://developer.atlassian.com/console/install/c66053cc-c0b5-4f35-a27b-a5490c2801f9?signature=AYABeN94Pg5M5U3ljiaDaKq0nr0AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBnE6NFW3OKv%2FMjcMs9lP0EAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOCPavY1rxt3KqbShwIBEIA7YfOFpCfr3jC3AAWsk3vcGISRJppzjFqibp4IeMiS4nNa7YECYrzTCQSFK2P0RGC%2BtpdrewCCNOEeXM4AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHLwl2ASsMgrSy%2FBGywKDxjAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMg25rwSUzSn34ZLHKAgEQgDtI%2BWdJDv5brei4ci8zApQ6ThRD0dMHsbvLsdAy1LAVjhDDCYpbWYDcVV9F5mRX5Zzhd2aLRPxTg9pRwQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAeEansp1eS%2F70EHTZyoCQjgAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy1ab07XG4lPLEg2zUCARCAOx7bE4wpEmdMbKxLEPnSPm4emhbCz9URHFcjYgemxVSiZNbVrug%2BxAD1mZ5sAdxLTFlB42DLyePqBKEwAgAAAAAMAAAQAAAAAAAAAAAAAAAAALa55n1aXzn%2BlJfuxjygVzT%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJKzft3UeTROO%2Folon6w9Nw6IOmzJcYFWkShC6Cg%2FmJAUeAXuxYifRyPCWAkQVfVoq3OXsyZ1uyI6Q%2F4ZbLwpnzlNo%3D&product=jira
- **App ID:** `ari:cloud:ecosystem::app/c66053cc-c0b5-4f35-a27b-a5490c2801f9`
- **Source code:** https://github.com/kdjkdj1234567890-bit/scopeguard-forge
- **Demo video (public, 4:21, under 5 min):** https://youtu.be/TVRIQxOAnac
- **Demo site (live):** https://scopeguardai.atlassian.net/jira/software/projects/ACME/apps/c66053cc-c0b5-4f35-a27b-a5490c2801f9/b8f24723-1734-4d4d-81fa-ce76229ddd3b

1. Open the installation link and install the app on any Jira Cloud site (you must be a Jira admin there). No configuration is needed to evaluate it.
2. Open any Jira project → in the left navigation click **ScopeGuard Risk** (the app's project page) → press **Load demo project (1 click)**. A realistic 7-deliverable SOW (Acme Retail Group, $85/h) and 14 analysed change requests are seeded instantly: risk band **High (62/100)**, **$26,030 at risk** across **9 open change requests**.
3. Open any issue in that project. Under the summary, click the **View app actions** icon and pick **ScopeGuard AI** (this is how Jira adds a `jira:issuePanel` to a work item — one click, once per issue). Either press **Analyse this issue** on your own issue, or create a new issue titled *"Integrate SAP ERP to sync inventory and orders every 15 minutes"* with the description *"Please connect the shop to our SAP ERP so stock levels and orders stay in sync in near real time."* — the panel shows **Out of scope, 88% confidence, 44 h, $3,740**, the exclusion clause it hit (X2 ERP integration) and the matched SOW item.
4. Press **Draft client email + CR** to see the client email and the change request generated from the same analysis, then **Post CR as Jira comment** to attach the CR to the issue and label it `scope-creep`.
5. Optional (Rovo, where enabled on your site): ask the **ScopeGuard Analyst** agent *"Is ACME-1 in scope for our SOW?"*. Optional (MCP): connect `https://mcp.atlassian.com/forge/c66053cc-c0b5-4f35-a27b-a5490c2801f9` to Claude or Cursor and ask the same question.

Notes for judges: the 14 seeded demo detections use the demo dataset's ids (ACME-142 … ACME-181) so the numbers are fixed and comparable; every issue you analyse in your own project is stored under its real key and is added to the same dashboard. To use a real contract, go to the project page → **Update SOW** → paste the scope section (`samples/acme-sow.txt` is the format) → **Preview parsed SOW** → **Save as baseline**.

## Project story (full description)

### Inspiration

Every agency loses money the same way. A fixed-price project is signed against a
statement of work, and then the client writes *"can you also add three more
reports?"* in a Jira comment. Someone picks it up because it is two lines of work,
nobody opens the contract, and six weeks later the team has delivered 200 hours
that were never billed. At that point it is socially impossible to send the
invoice.

We kept watching this happen in delivery teams, and the pattern was always the
same: **the decision that protects the margin has to be made in the issue, at the
moment the request arrives, with a number attached.** Not in a contract review
two weeks later, and not in a spreadsheet the PM fills in on Fridays.

### What it does

ScopeGuard AI is a Forge app that turns the statement of work into a live guard
for the project.

- **Scope check on every issue.** You paste the scope section of the SOW once.
  ScopeGuard compares each issue, description and comment with it and returns a
  verdict — *in scope*, *likely out of scope*, *out of scope*, *needs
  clarification* — together with the evidence: the deliverable it matched, the
  exclusion clause it hit, the coverage percentage, and the change type.
- **A price, not an opinion.** Extra work is estimated in hours and money from
  your own rate card, with a range, a role, a schedule impact and a line-by-line
  breakdown of what made it bigger ("3 reports", "unbounded wording 'all'",
  "legacy system risk").
- **One-click client pack.** A polite client email with three options (approve,
  defer, swap for something of equal size) and a formal change request with the
  effort breakdown, the SOW assumptions and an approval block. Both documents are
  generated from the same analysis object, so the numbers can never disagree.
- **A risk dashboard for the people who sign.** Money at risk, unbilled hours,
  open change requests, the top drivers, and — importantly — the difference
  between what you recovered as approved changes and what you conceded for free.
- **Automatic.** A Forge trigger checks every new issue and every new comment,
  labels what is out of scope, and can post an internal note. The client email is
  never sent by the app: a human reviews and sends it.
- **Ask in chat.** The same four functions are exposed as a Rovo agent, a Rovo
  skill and an MCP server, so "is ACME-142 in scope?" works in Rovo chat, and in
  Claude or Cursor through the Atlassian MCP endpoint.

### How we built it

The engine is deliberately deterministic and explainable, because a delivery
manager has to defend the verdict in front of a client. Requests and SOW lines
are tokenised and normalised into business concepts (`SSO / SAML / sign-in →
auth`, `API / webhook / sync → integration`, `GDPR / WCAG / audit → compliance`).
Each SOW deliverable is scored by **IDF-weighted coverage** of the request: how
much of what the client asked for already exists in that line item, where rare
words such as "stripe" or "sap" weigh more than common ones. Exclusion clauses are
scored by specific keyword hits plus coverage, so "native iOS app" trips the
"no native mobile apps" clause even when the request also mentions the storefront.
Phrase bigrams and operator-curated keywords add precision.

The verdict is an ordered rule set, not a threshold: an explicit exclusion beats a
fuzzy similarity; a revision round that is still unused is *in scope*; a defect
inside the warranty is *in scope*; an extension ("3 more reports") is *likely out
of scope* even when the words match the SOW. Low-confidence results stay low
confidence.

Estimation is `base[change type] + per-unit quantities + scope wideners`, anchored
so a change can never exceed 1.8× the effort of the closest SOW line item, then
priced at the role rate from the SOW rate card and converted into working days.

The UI is a single UI Kit 2 bundle that serves both the issue panel and the project
page (the product context decides which). State lives in Forge KVS with
hierarchical keys (`sow#`, `det#PROJECT#ISSUE`, `cfg#`), and detections are keyed
by issue so re-analysis updates instead of duplicating, keeping the previous
verdict in a history array. Jira writes go through the Jira Cloud REST API v3 as
the app, and comments are posted as valid ADF via a small Markdown → ADF converter
shipped with tests.

There is no external service, no egress, and no data stored outside Atlassian.

### Challenges we ran into

- **Explaining a verdict without an LLM.** It is easy to be right and impossible to
  be trusted. Coverage with IDF plus evidence lists turned out to be the thing
  delivery leads actually wanted: they can point at the clause.
- **"In scope" matters as much as "out of scope".** A tool that only says "bill
  them" gets switched off in a week. Modelling included revision rounds and
  warranty defects made the app usable in a real client relationship.
- **Extensions are semantically in scope but commercially not.** "3 more reports"
  matches the reporting deliverable almost perfectly. We added a quantity and
  extension cue layer so the app reports "the delta" instead of a confident no.
- **Forge constraints.** Comments need ADF (hence the converter), the app must not
  loop when it writes a label (hence the input hash), and `app.rovo` is not yet in
  the published CLI schema, so it ships commented with the exact block to paste.
- **Runtime vs local tests.** The first live run of the Jira REST helpers failed
  on the deployed runtime because `@forge/api` v8 exposes `asApp()` as a named
  export, not the older `api.asApp()` namespace that local tests never call. It
  surfaced in the live issue panel, was fixed in one place (`src/lib/jira.js`),
  a regression test now guards the import, and the app was redeployed and
  re-verified on the site (re-analyse, CR comment, auto-label all confirmed).

### Accomplishments we are proud of

- 74 tests, no network and no Atlassian login, including an in-memory `@forge/kvs`
  that exercises seeding, deduplication, decisions and dashboard assembly.
- The manifest validates against Atlassian's own schema (`@forge/manifest`) with
  zero messages, and the test suite guards every reference `forge deploy` would
  reject.
- The app is deployed live on a Jira Cloud site and exercised end to end:
  dashboard, issue panel, what-if check, email + CR drafting, CR comment posting,
  and automatic trigger analysis + `scope-creep` labelling on new issues.
- The demo is one click: a judge sees $26,030 at risk across nine open change
  requests before typing anything.
- The same engine answers in the issue panel, on the dashboard, in Rovo chat and
  through MCP — no divergent answers.

### What we learned

Scope creep is not a contract problem, it is a timing problem. The value is not in
detecting the change; it is in producing the *sentence* the PM can send at the
right moment, with a number they can defend.

### What's next

- `rovo:agentConnector` and Teamwork Graph: pull decisions and ownership from the
  graph to attribute scope creep to the right team and client.
- More SOW formats (DOCX/PDF import, Confluence page as the source of truth).
- A "margin recovered" report for finance, and per-client negotiation history.
- Multi-language SOW support (the matcher is English-first today).

## How it meets the technology requirement (short answer for the form)

> A Forge app extending Jira with a UI Kit issue panel and project page, two
> product-event triggers (`avi:jira:created:issue`, `avi:jira:updated:issue`,
> `avi:jira:created:comment`), four Forge actions exposed through a `rovo:agent`, a
> `rovo:skill` and a `rovo:mcp` server, and Forge KVS for state. Jira data is read
> and written with the Jira REST API as the app; no external services are used.

## Bonus prize notes

- **Best Agents (Rovo):** `rovo:agent` + `rovo:skill` (`scope-creep-triage`) +
  four actions. Try: *"Is ACME-142 in scope for our SOW?"*
- **Best app with Atlassian MCP:** `rovo:mcp` exposes the four actions at
  `https://mcp.atlassian.com/forge/c66053cc-c0b5-4f35-a27b-a5490c2801f9`.
- **Best Marketplace published app:** listing copy in `docs/MARKETPLACE_LISTING.md`;
  attach the Marketplace review ticket link to the submission.
