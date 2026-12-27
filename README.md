# DealFlow

Shows a real estate agent which deals need action today, and shows their manager where the pipeline is stuck without a status meeting.

**Live URL:** https://new-western-dealflow.vercel.app (demo logins are sent privately)
**Track:** 2, Agent Deal Pipeline
**Video walkthrough:** https://youtu.be/1Hpcn6H-i0I

![Daniel's Today page](docs/screenshots/agent-today.png)

## The problem

Daniel juggles about 30 live deals across a spreadsheet, texts and sticky notes. Deals rarely die loudly: a follow-up is missed, nobody calls for a week, and the seller signs with someone else. His manager Priya only finds out by asking.

## What I built

Sign in as an agent:

1. **Today** says how many deals need you and lists them: overdue follow-ups, deals with no next step, deals gone quiet, then follow-ups due today.
2. Open the first one. Mark the follow-up done with an outcome, and set the next step with a date.
3. Move the deal. Only moves that make sense from its current stage are offered. Losing a deal needs a reason.
4. **Pipeline** shows every deal by stage, with search and filters.

Sign in as the manager: **Overview** shows count, value and average time by stage, what is slipping and with which agent. Every problem count links to the deals behind it, and every deal has its full history. Managers cannot change deals.

![Priya's Overview page](docs/screenshots/manager-overview.png)

## Key decisions

- **A deal must always have a next step.** "No next step" ranks above "gone quiet", because nothing will ever remind you about it.
- **Rescheduling does not count as contact.** Pushing a date forward cannot hide a stale deal.
- **The database is the security boundary.** Users can read only what they are allowed to and cannot write to any table. The only write path is four functions that check ownership and rules and record history in one transaction.

More in the [decision log](DECISION_LOG.md).

## Architecture

Next.js 16 (App Router, TypeScript) on Vercel, Supabase Postgres and Auth. Expected cost: $0 per month on free plans.

Rules live in `src/domain` as pure functions. Details and diagram: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Security: [docs/SECURITY.md](docs/SECURITY.md).

## Running locally

Needs Node 22 or newer and Docker. The local stack runs the real Supabase Postgres, Auth and REST services, on localhost only.

```bash
npm ci
npm run stack     # starts the services, creates demo users, loads data, writes .env.development.local
npm run dev       # http://localhost:3600
```

Sign in as `daniel@dealflow.example`, `marcus@dealflow.example` or `priya@dealflow.example`. The local-only password is `LOCAL_PASSWORD` in `scripts/local-stack.mjs`. `npm run stack:reset` restores the data, `npm run stack:down` deletes the stack.

Environment variables: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`. Hosting: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Tests

```bash
npm test                              # rules, plus access control on an embedded Postgres. No Docker needed.
npm run build && npm run test:e2e     # browser tests against the local stack
npm run check                         # types, lint, tests, build
```

They cover every stage transition, staleness limits, time zones, totals, permissions, rollback and concurrency. See [docs/TESTING.md](docs/TESTING.md).

## AI usage

[AI_LOG.md](AI_LOG.md) lists the tools, prompts, mistakes and checks, and links to the full history.

## Known limitations

- Agents cannot create deals, edit a deal's value or change a closing date after signing. The demo starts from the 30 provided properties.
- One team, one time zone (Central), no reassignment between agents.
- Nothing is sent outside the app: no email, text or push reminders.
- Demo dates are relative to the day of seeding. The seed refreshes nightly only until somebody edits a deal, so an edited demo ages until it is reset.
- The history list shows the latest 200 entries of a deal.
