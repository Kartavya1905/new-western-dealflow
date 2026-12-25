# Security

## What is protected

Deals, their history and user roles. Agents see and change only their own deals. Managers see everything and change nothing. Everyone else gets nothing.

## Controls and how they were tested

| Control | Where | Tested by |
| --- | --- | --- |
| Row Level Security on every table | `0002_access_control.sql` | `tests/db/access.test.ts`, `tests/e2e/access.spec.ts` |
| No write privileges on any table | `0002_access_control.sql` | 12 direct write and bypass attempts for each of 4 kinds of caller |
| Ownership and role checked in every write function | `0003_deal_operations.sql` | Direct API calls with real tokens |
| Stage rules enforced by the database | `0003_deal_operations.sql` | Every disallowed pair is attempted |
| Pinned `search_path` on privileged functions | `0002`, `0003` | Catalog check |
| At most 30 changes per user per minute | `lock_own_deal` | `tests/db/workflow.test.ts` |
| Session cookies HttpOnly and SameSite=Lax, Secure when hosted | `src/lib/env.ts` | Browser test (Secure needs the hosted site) |
| Content Security Policy with nonces, no framing | `src/proxy.ts` | Browser test |
| Notes rendered as text | React | Browser test with an HTML payload |
| Input length, format and body size limits | `validation.ts`, SQL checks, `next.config.ts` | Unit and database tests |

**Cross-site requests:** Next.js compares Origin and Host for server actions, and cookies are SameSite=Lax. **Redirects:** all targets are fixed, so there is no open redirect.

The write functions run with elevated rights (`SECURITY DEFINER`) because callers have none. Each one therefore begins by checking the caller, and only signed-in users may execute them.

## Secrets

The app needs the project URL and the publishable key. Neither is privileged, both stay on the server, and the app refuses to start with a secret key. Demo passwords are sent privately. The credentials in `supabase/local` work only on localhost.

## Remaining risks

- Demo accounts are shared, so reviewers can see and change each other's edits.
- Sign-in limits are Supabase defaults and apply to the app's servers as a whole, not per visitor.
- A signed-out access token stays valid until it expires (one hour by default).
- Styles allow `unsafe-inline`. Scripts do not.
- There is no multi-factor sign-in, password reset, audit of reads or alerting.

That is why this is a demo and not a production system. It should hold synthetic data only.
