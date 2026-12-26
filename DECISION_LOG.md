# Decision Log

## The user and the problem, in my own words

Daniel does not need another place to store deals. He needs to know, before his coffee is finished, which seller he is about to lose. Priya needs to see the same thing across the team without interrupting anyone. Success is that no active deal can go quiet without somebody seeing it.

## Five decisions I made

1. **Decision (product):** The first screen is a ranked work list: overdue, no next step, gone quiet, due today. **Options:** a Kanban board first, a chart dashboard, or a list. **Why:** a board shows where deals are, not which one to call. The board is one click away. The ranking is a fixed rule that can be explained, not a score.
2. **Decision (workflow):** Seven stages with an allowlist of moves. Losing a deal, or reopening a signed one, requires a reason. Going under contract requires a closing date. Closed and lost are final. **Options:** free movement between columns, or a strict forward-only line. **Why:** real deals do go backwards (an inspection reopens the price), but a lead cannot jump to closed. The reason is what Priya would otherwise have to ask for.
3. **Decision (staleness):** Limits differ by stage (2 days for an open offer, 5 for evaluation), counted in Central calendar days. Notes, stage moves and completed follow-ups count as activity. Rescheduling does not. **Options:** one limit for all stages; any edit counts as activity. **Why:** silence after an offer is more dangerous than during an evaluation, and if moving a date counted, the easiest way to clear a warning would be to do nothing.
4. **Decision (technical, security):** No user can write to any table. Four database functions check identity, ownership and rules, then save the change and its history together. **Options:** check in the app server and write with an admin key; or allow table updates limited by Row Level Security. **Why:** with an admin key, one forgotten check exposes everything. With table updates, a user with a valid token could skip the workflow by calling the API directly. The cost is some logic in SQL, and a transition table that exists twice. A test fails if the two differ.
5. **Decision (hosting):** Vercel and Supabase free plans. **Options:** one VM running everything, or a platform with its own database add-on. **Why:** both deploy from Git, Supabase includes authentication and Row Level Security, and there is no server to maintain. No admin key is deployed at all.

## Assumptions

- "About 30 live deals" describes one agent. With 30 properties supplied, I gave Daniel 20 and a second agent 10, so the manager view has a team to show.
- Deal value is the asking price until an offer exists, then the offer price. If Priya cares about margin, value should come from the resale and repair estimates instead.
- Deadlines are days, not times. If agents work in hourly windows, the follow-up needs a time.
- Central Time suits most of the listed cities. Atlanta and Indianapolis are an hour ahead. A multi-region team would need a time zone per agent.
- The stage limits are my starting guesses. Real closing data should replace them.

## What I cut

- **AI-drafted messages and forecasting.** A wrong prediction costs more trust than a clear rule earns, and it adds cost and data risk.
- **Creating and editing deals.** The brief is about deals slipping, not about entry forms. It is the first thing I would add.
- **Drag and drop.** Buttons work with a keyboard and a thumb, and there is room to ask for the reason.
- **Notifications.** Sending real messages needs consent and delivery handling. The Today page does the job inside the app.

## What broke

- **Some deals showed "Nothing here".** Seeded ids were valid in Postgres, but the input check was stricter and rejected some of them. All unit and database tests passed. Browser tests found it.
- **"Next step saved" never appeared.** The confirmation sat inside a section that closes after saving. Browser tests found it.
- **The manager table overflowed at 320 px, twice.** The layout test found it. My fix passed on Windows, then the first CI run failed on Linux, where the font is slightly wider: the page margin had hidden a table that was still too wide. The test now measures the tables themselves.
- **The Supabase CLI would not start.** Windows blocks the unsigned program on my machine. I left that protection on and wrote a small Compose file that runs the same services.
- **CI failed on a documentation change.** The image registry refused the download because of a limit shared by all users of GitHub runners. The identical images now come from the GitHub registry.
- **Deployment:** nothing broke. The first build went live without a code change. The database scripts had already been run against a local copy of Supabase, and the local tests used the production build.

## Hosting and cost

Vercel (app) and Supabase (Postgres, Auth), $0 per month at this scale. Free Supabase projects pause after a week without activity, so a daily health check calls the database.

If 1,000 people use it tomorrow, sign-in breaks first: requests reach Supabase from Vercel's servers, so its per-address sign-in limit is shared by everyone. Next is the manager overview, which loads all visible deals and totals them in the app. That is fine for thousands of deals and wrong for hundreds of thousands, where the totals should move into SQL.

## If I had one more week

1. **Create and edit deals, and change a closing date.** Without this nobody can use it for real work.
2. **A morning email with the same ranked list,** because the deals that slip most belong to people who did not open the app.
3. **Time in stage and conversion rates,** which the history already supports, to replace my guessed limits with measured ones.
