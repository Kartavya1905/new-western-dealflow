# AI Log

DealFlow, Track 2: Agent Deal Pipeline

## Tools I used

- **ChatGPT (OpenAI):** explained the challenge, compared the three tracks, and planned the architecture, technology, database design, access control, business rules and security precautions. It wrote the first implementation brief for Claude Code and the brief for the video, reviewed the finished repository against the submission requirements, and generated the YouTube thumbnail.
- **Claude Code (Claude Opus):** built the Next.js application, database schema and migrations, sign-in, Row Level Security, database functions, workflow rules and tests. It also did the debugging, most of the hosted setup and the documentation drafts. It checked the brief against the official challenge first.
- **Video:** the narration is my own recorded voice. Claude Code drafted the narration script, recorded the running app with Playwright, cleaned the audio and edited the video with FFmpeg. An earlier version used a synthetic voice (Piper) and was replaced.

No AI model runs inside DealFlow. AI helped with development, verification, documentation and presentation, not with decisions the app makes.

## Three prompts that mattered

1. **The execution brief** (prepared with ChatGPT, given to Claude Code). I wanted one plan covering requirements, architecture, access control, testing, deployment and documentation. It set the agent and manager roles, deal stages, allowed moves, attention priorities and staleness limits. Claude Code built from it and made the detailed implementation decisions.
2. **"A user must not gain access by changing a deal ID, manipulating the client, or calling an endpoint directly"** (from the brief). The aim was to hold even when someone bypasses the frontend. No table can be written to directly. Four database functions make every change, check ownership and workflow rules, and record history in the same transaction. Tests attack the API with real users' tokens.
3. **"The calculation should accept an injectable current time"** (from the brief). The aim was to make follow-up and staleness rules testable. They became pure functions that take the time as an input, so tests can check that 11:30 PM in Texas is still today although it is already tomorrow in UTC.

## Where the AI was wrong

**It produced valid data that its own validation rejected.** Claude Code generated fixed deal ids by turning an MD5 hash into a UUID, and separately validated ids with Zod's `z.uuid()`. Postgres accepts any 128-bit value as a UUID. Zod also checks the version bits. Some deals, including the first one in the data, opened as "Nothing here".

- **How it was caught:** 116 unit and database tests passed, because none of them went through both parts. The first browser run failed on deal pages, and the screenshot showed the wrong page.
- **What changed:** ids are now checked with `z.guid()`, which matches the database, and a regression test uses the real failing id.

Two more, also caught by browser tests:

- **Invisible confirmation:** a success message sat inside a section that collapses after saving, so users never saw it. It was moved to a visible place.
- **Unstable security test:** a test edited a hidden field before the page was interactive. The page restored the field and the test failed at random. The database showed access control had held, so the test now waits for the page instead of being retried.

## How I verified the work

Claude Code ran the automated checks. I reviewed the app and the reported results.

- **144 tests passing:** 77 unit tests (workflow, staleness, dates, validation, totals), 40 database tests (access, transitions, rollback, simultaneous changes) and 27 browser tests on the production build (full workflows, saved data, layouts, accessibility, security). GitHub Actions passes too.
- **Five rules were broken on purpose** (ownership check, table permissions, a transition, a staleness limit, the time zone). Tests failed each time.
- **Also checked:** role-based access, changing another agent's deal, HTML injection, and data surviving a new deployment.

These results come from [docs/TESTING.md](docs/TESTING.md) and the CI records. They are not an independent security audit.

## What I did without AI

- Made the final choice of Track 2. ChatGPT had compared the three tracks and recommended it.
- Created the Supabase project, the three demo users and their password, and entered the API key in Vercel.
- Reviewed the app and approved each public step: publishing the repository, deploying the app and publishing the AI history.
- Coordinated the submission.

The architecture was developed with ChatGPT. I asked for the design, chose the direction and used the result as the brief. I do not claim to have written the AI-assisted architecture, code, tests or documentation on my own.

**What I would not trust AI to do:** decide that its own code is correct because it compiles or passes isolated tests. Business rules, database permissions, error handling and real user flows need separate checks.

## Full history

- Claude Code: [docs/AI_HISTORY.md](docs/AI_HISTORY.md), with private details removed as listed at the top of the file. It was exported on Dec 25 at 8:01 PM, so it does not cover the video or later edits.
- ChatGPT: [design, planning, project review and thumbnail](https://chatgpt.com/share/6b3094ce-9850-83e9-840b-a1a1fba4bf75)
- Video: https://youtu.be/1Hpcn6H-i0I
