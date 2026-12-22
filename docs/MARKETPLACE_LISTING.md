# Marketplace listing copy (for the "Best Marketplace published app" bonus)

Use this when submitting the app for Marketplace review: Atlassian Developer
console → your app → **Distribution** / **Listing**, then submit for review. Keep
the review ticket link; Devpost accepts either the live listing link or the
review ticket as proof for the bonus.

## Listing basics

| Field | Value |
| --- | --- |
| Name | ScopeGuard AI — Scope Creep Guard |
| Tagline (≤ 130 chars) | Catch scope creep in Jira, price the extra work from your SOW, and draft the client email and change request in one click. |
| Category (Marketplace) | Project management / Software development |
| Hosting | Forge (Atlassian-hosted) |
| Pricing model | Free 30-day trial, then per-user monthly |
| Supported products | Jira Cloud, Jira Service Management |

## Description

**Stop giving away work you were never paid for.**

Fixed-price projects lose margin in the gap between the contract and the backlog.
A client writes "can you also add three more reports?" in a comment, a developer
picks it up, and nobody checks the statement of work until the invoice.

ScopeGuard AI closes that gap inside Jira:

- **Scope check on every issue.** Paste the scope section of your SOW once.
  ScopeGuard compares each issue and comment with it and returns a verdict — in
  scope, likely out of scope, out of scope — with the evidence: the deliverable
  it matched, the exclusion clause it hit, and the coverage percentage.
- **A price, not an opinion.** Extra work is estimated in hours and money from
  your own rate card, with a range, a role, and a schedule impact.
- **One-click client pack.** A polite client email with three options (approve,
  defer, swap) and a formal change request with an effort breakdown and an
  approval block. Both are drafted from the same numbers.
- **A risk dashboard for the people who sign.** Money at risk, unbilled hours,
  open change requests, top drivers, and the difference between what you
  recovered and what you conceded for free.
- **Automatic.** A Forge trigger checks every new issue and comment, labels what
  is out of scope, and can post an internal note.
- **Ask in Rovo.** "Is ACME-142 in scope?" or "how much is at risk on this
  project?" — answered by a Rovo agent with the same engine, or from Claude and
  Cursor through the Atlassian MCP server.

**Built to protect the relationship, not just the invoice.** Revision rounds that
are still included stay in scope. Defects inside the warranty are never billable.
Uncertain requests are reported as uncertain. Nothing is emailed automatically:
ScopeGuard drafts, you decide.

**Data stays in Jira.** Forge-hosted, no external services, no egress. Stored
data is limited to the SOW text you paste, issue keys, and the analysis results.

## Highlights (bullet list for the listing page)

- Verdict with evidence, not a black box
- Effort, price and schedule impact from your SOW rate card
- Client-ready email + change request in one click
- Project risk dashboard with money at risk and margin leakage
- Automatic checks on new issues and comments
- Rovo agent, Rovo skill and MCP tools included
- Forge-hosted: no data leaves Atlassian

## Support and privacy statements (required fields)

- **Privacy policy**: state that the app stores SOW text, issue keys, summaries
  and analysis results in Forge hosted storage; no data is sent outside
  Atlassian; uninstalling retains data for the Forge retention window.
- **Support contact**: your email address.
- **Documentation link**: the repository README.

## Before submitting for review

1. `app.licensing.enabled: true` in `manifest.yml` (required to list a paid app).
2. A screenshot set: issue panel verdict, email/CR modal, project dashboard.
3. A 30-second GIF of the analyse → draft → post flow.
4. Confirm no external egress permissions are requested.
5. Run `forge lint` and fix warnings; then **Submit for review** and copy the
   review ticket URL into the Devpost submission as bonus proof.
