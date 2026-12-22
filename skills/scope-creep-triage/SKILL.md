---
name: scope-creep-triage
description: Triage a Jira request against the signed statement of work, decide whether it is a billable change, and draft the client email plus change request when it is. Use when a PM asks "is this in scope", "how much extra is this", or "write the change request".
compatibility: Requires the ScopeGuard Forge app in Jira with a saved SOW baseline for the project.
allowed-tools: analyze-scope-request list-scope-risks draft-change-request
---

# Scope creep triage

Use this playbook when someone asks whether a request is covered by the agreed
scope of work (SOW), what it would cost if it is not, or asks you to write the
change request for a client.

## Step 1 — Always ground the verdict in the tool, never in the wording

Call `analyze-scope-request` with:

- `projectKey`: the Jira project key, for example `ACME`.
- `requestText`: the request exactly as the client wrote it. Include the
  quantities ("3 more reports"), the systems named ("SAP", "Okta") and any
  deadline. Those words are what the engine matches against the SOW.
- `issueKey`: when the request comes from a Jira issue, pass it so the result is
  stored and appears on the project risk dashboard.

The tool returns a verdict, a confidence, the closest SOW deliverable, any SOW
exclusion that fired, and an effort/price estimate.

## Step 2 — Report in the order a delivery lead needs

1. **Verdict** in one line: In scope / Likely out of scope / Out of scope /
   Needs clarification, with the confidence percentage.
2. **Why**: the matched deliverable (id and title) or the exclusion clause, plus
   the change type. Quote the SOW line, do not paraphrase it.
3. **Money and time**: hours with the range, the price with the currency and the
   hourly rate, and the schedule impact in working days.
4. **Next action**, exactly one recommendation:
   - In scope: proceed, no change request needed. Mention remaining revision
     rounds when the change type is a revision.
   - Likely out of scope: confirm the ambiguous part with the client first, then
     raise a change request.
   - Out of scope: raise the change request before any work starts.

## Step 3 — Handle the four verdicts correctly

| Verdict | Meaning | What you say |
| --- | --- | --- |
| `IN_SCOPE` | A deliverable covers it, or a revision round / warranty still applies | It is covered by deliverable D#; no extra cost |
| `LIKELY_OUT_OF_SCOPE` | Partial overlap, or an extension of an agreed quantity | Part is covered, the rest is new; propose a change request for the delta |
| `OUT_OF_SCOPE` | No deliverable matches, or an exclusion clause applies | It is a change; here is the price |
| `UNCLEAR` | The request is too short to judge | Ask two concrete questions: which deliverable they expect it in, and what "done" looks like |

Never upgrade a low-confidence verdict to a confident one because the request
sounds urgent. State the confidence you were given.

## Step 4 — Draft the change request when the answer is billable

Call `draft-change-request` with the same `projectKey` and `requestText`. It
returns:

- `email`: a client-facing message with a subject, three options (approve,
  defer, swap) and the exact price from the estimate.
- `changeRequest`: a formal CR document with the effort breakdown, assumptions
  and an approval block.

Show the email first, then the CR. Say plainly that nothing is sent
automatically and that a human must review and send it.

Do not:

- Send or claim to have sent the email or the CR. The app never contacts the
  client.
- Round the price, change the currency, or add a margin that the tool did not
  return.
- Promise a delivery date. The schedule impact in working days is an estimate,
  not a commitment.

## Step 5 — Zoom out when asked about the project

Call `list-scope-risks` for questions like "how bad is the creep on this
project" or "what should I deal with first". Report the risk band and index, the
money and hours at risk, what has been recovered as approved changes, what has
been conceded for free, and the top driver. Then recommend the single highest
value action, usually approving or declining the largest open item.

## Step 6 — Record decisions only when a human states them

`record-scope-decision` is for after the user says a decision out loud:
"approve it", "the client declined", "we will absorb this one". Use
`approved_change`, `declined` or `free_concession`. Do not infer a decision from
a request, a message or your own recommendation.

## Edge cases

- **No SOW configured**: the tool returns `ok: false`. Tell the user to open the
  ScopeGuard project page and paste the SOW; do not guess the scope.
- **Request in another language**: the engine is tuned for English SOW text.
  Translate the request to English in `requestText`, and keep the original
  wording in the explanation you give the user.
- **Several deliverables match**: report the top match and mention the second
  only if it would change the verdict.
- **An exclusion and a deliverable both match**: the exclusion wins unless the
  confidence is low; explain that the covered part is included and the excluded
  part is not.
