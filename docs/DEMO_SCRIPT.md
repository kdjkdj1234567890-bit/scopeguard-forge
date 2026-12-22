# Demo video script (4:45, under the 5-minute limit)

Rules: the video must be under 5 minutes, uploaded to YouTube as **public**, show
the app actually running, and use no third-party trademarks or music you do not
own. Screen recording with your own voice is perfect; captions are a bonus.

Before recording:

1. `forge deploy` and `forge install` on a clean dev site.
2. Open the project → **ScopeGuard Risk** → **Load demo project (1 click)**.
3. Open `ACME-151` in a second tab, and the Rovo chat panel in a third.
4. Zoom the browser to 110–125% so text is readable at 1080p.
5. Close Slack, mail, and any other tab with client names.

---

## 0:00 – 0:25 · The problem (talking head or slides)

> "A fixed-price software project loses money in a very specific way. The client
> writes 'can you also add three more reports?' in a Jira comment. Someone picks
> it up. Nobody opens the contract. Six weeks later the team has delivered 200
> hours that were never billed — and it is too late to ask.
>
> The decision has to happen where the request lands, in the issue, with a price
> attached. That is what we built."

## 0:25 – 0:45 · What it is

Show the project page with the demo loaded.

> "ScopeGuard AI is a Forge app for Jira. It reads the signed statement of work,
> checks every incoming request against it, prices the work that falls outside,
> and drafts the client email and change request in one click.
>
> This is a real agency SOW: seven deliverables, six exclusions, an 85 dollar
> rate card. These are fourteen requests a delivery team actually received."

## 0:45 – 1:25 · The dashboard (the business case)

Point at the risk header, then the drivers.

> "One number a director can act on: twenty-six thousand and thirty dollars
> at risk, 298 unbilled hours, across nine open change requests. Risk band: high,
> index 62 out of 100.
>
> The dashboard tells you where it comes from: two integration requests, one data
> migration, compliance, performance. And it separates money you recovered —
> approved changes — from margin you already gave away as a free concession."

Click **Refresh** so the numbers visibly re-derive.

## 1:25 – 2:25 · The issue panel (the core loop)

Switch to `ACME-151`: *"Integrate SAP ERP to sync inventory and orders every 15
minutes."*

> "This is the moment. The panel says: out of scope, 88 percent confidence, new
> system integration. It hit exclusion X2 — ERP integration is explicitly out of
> scope — so the verdict does not depend on my opinion of the wording.
>
> It prices it: 44 hours, 3,740 dollars at the SOW rate, two and a half working
> days. And it shows why: the matched deliverable, the exclusion clause, the
> change signals."

Then use **Check a request before it reaches the backlog** and paste:

> "Add 3 more regional sales reports to the dashboard."

> "The what-if box is how a PM answers a client in a meeting before anything
> reaches the backlog. This one is only *likely* out of scope — the words match
> the reporting deliverable, but 'three more' extends the agreed quantity, so it
> offers the delta instead of a confident no."

## 2:25 – 3:05 · The two documents

Back on `ACME-151`, press **Draft client email + CR**.

> "One click gives the two things that actually get money recovered. The email is
> written to keep the client: thanks, names the SOW line, states the impact,
> offers three options — approve, defer, or swap — and asks for an explicit
> 'approved'. The change request has the effort breakdown, the assumptions, and a
> signature block."

Press **Post CR as Jira comment** → the issue gets the CR and the `scope-creep`
label.

> "It also lands the CR in the issue and labels it, so the work is traceable.
> Nothing is emailed automatically — a human sends that."

## 3:05 – 3:45 · It is not a 'bill everything' machine

Open `ACME-163` (another design round) then `ACME-165` (declined card error).

> "Two checks that matter for trust. This design request says 'another round' —
> and the SOW still has a revision left, so ScopeGuard says *in scope*. This
> check-out error is a defect inside the 30-day warranty — also *in scope*.
>
> A tool that always says 'bill them' gets switched off in a week. This one
> protects the relationship in both directions."

## 3:45 – 4:20 · Rovo agent and MCP

Open Rovo chat.

> "Under the hood these are Forge actions, so the same engine answers in Rovo
> chat."

Type: `Is ACME-174 in scope, and how much is at risk on this project?`

> "The agent calls the analyze and risk tools and comes back with the verdict and
> the money — the same numbers as the dashboard. The same four tools are exposed
> through the Atlassian MCP server, so Claude or Cursor can ask the same question
> from outside Jira."

## 4:20 – 4:45 · Automation and close

Create a new issue: *"Add a native iOS app for loyalty members"* and watch the
panel/label appear.

> "And nothing has to be clicked: a Forge trigger checks every new issue and every
> new comment, labels what is out of scope, and feeds the dashboard.
>
> ScopeGuard AI: the contract, in the issue, with a price. Thank you."

---

## Shot list checklist

- [ ] Dashboard with the risk number visible (0:45)
- [ ] Issue panel verdict + estimate on `ACME-151` (1:25)
- [ ] What-if result on the "3 more reports" text (2:05)
- [ ] Email + CR modal, scrolled to the price and the approval block (2:25)
- [ ] Comment posted on the issue (2:55)
- [ ] Two in-scope examples (3:05)
- [ ] Rovo chat answer (3:45)
- [ ] New issue auto-labelled (4:20)
- [ ] End card with the GitHub link and the app name (4:40)

## Things not to say

- Do not claim the app sends email, negotiates, or guarantees a delivery date.
- Do not show real client names; the demo data is fictional on purpose.
- Do not call the estimate "accurate" — call it a range that a human reviews.
