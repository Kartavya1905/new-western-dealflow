# AI Log

## Tools I used

- **Claude Code (Claude Opus)** in the Claude desktop app: read the challenge, wrote the code, SQL, tests and documentation drafts, and ran and debugged them.
- **ChatGPT:** planned the challenge and helped write the brief that Claude Code worked from.

Nothing in the running product uses AI.

## Three prompts that mattered

1. **The execution brief** (planned with ChatGPT, given to Claude Code). It fixed the users, the stages and allowed moves, the staleness limits, the priority order, the permission model and the rule that results must never be claimed without running them. Everything was built from it. Claude Code compared it with the official repository first.
2. **"A user must not gain access by changing a deal ID, manipulating the client, or calling an endpoint directly"** (from the brief). It led to the biggest design choice: no table is writable, and tests attack the API directly with a real user's token.
3. **"The calculation should accept an injectable current time"** (from the brief). It made the rules pure functions, so tests can check that 11:30 PM in Texas is still today although it is already tomorrow in UTC.

## Where the AI was wrong

**It produced valid data that its own validation rejected.** Claude generated fixed deal ids by turning an MD5 hash into a UUID, and separately validated ids with Zod's `z.uuid()`. Postgres accepts any 128-bit value as a UUID. Zod also checks the version bits. Some deals, including the first one in the data, opened as "Nothing here".

- **How it was caught:** 116 unit and database tests passed, because none of them went through both parts. The first browser run failed on deal pages, and the screenshot showed the wrong page.
- **What changed:** ids are now checked with `z.guid()`, which matches the database, and a regression test uses the real failing id.

Other mistakes caught by running things:

- A success message was placed inside a section that collapses after saving, so users never saw it.
- A security test edited a hidden field before the page was interactive. The page restored the field and the test failed at random. The database showed access control had held, and the test was corrected rather than retried.

## How I verified the work

- 117 unit and database tests, and 27 browser tests on the production build against real Postgres and Auth.
- Expected transitions are written out by hand in the test, not derived from the code.
- Five rules were broken on purpose (ownership check, table permissions, a transition, a staleness limit, the time zone). Tests failed each time.
- Attacks with valid logins, bypassing the app: reading and changing another agent's deals, writing to tables, changing roles, skipping stages, and three simultaneous moves of one deal.
- Screenshots of the main pages were inspected at phone and desktop widths.

## What I did without AI

- **Choosing Track 2.**
- **Setting up the accounts and demo users.** I created the Supabase project, added the three demo users and their password, and entered the API key in Vercel. Claude Code did the rest of the hosted setup in my browser.
- **Reviewing the app and approving each public step:** publishing the repository, deploying the app and publishing the AI history.

The system design was shared work: I did part of it myself and part with ChatGPT. The workflow and the other product decisions came out of brainstorming with ChatGPT. Claude Code wrote the code, the tests and the documentation drafts, and made the detailed implementation choices.

## Full history

- Claude Code: [docs/AI_HISTORY.md](docs/AI_HISTORY.md), with private details removed as listed at the top of the file
- ChatGPT: _share link to be added_
