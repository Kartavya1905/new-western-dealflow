# Testing

| Suite | Command | Tests | Needs |
| --- | --- | --- | --- |
| Rules | `npm run test:unit` | 77 | Nothing |
| Database | `npm run test:db` | 40 | Nothing. Real migrations on Postgres compiled to WebAssembly |
| Browser | `npm run build && npm run test:e2e` | 27 | Docker, after `npm run stack` |

Results on 2026-12-25 (Windows 11, Node 24): all 144 passed, types and lint clean, `npm audit` reported 0 vulnerabilities.

- **Rules:** all 49 stage pairs, staleness at the limit and one day past it, missing dates, combined flags, ordering, Central Time against UTC, daylight saving, totals in cents, input validation.
- **Database:** reads and writes as each kind of user, 12 ways around the workflow, every disallowed transition, rollback when history fails, stale-stage conflicts, rate limit, demo data mix, and that SQL and TypeScript transitions match.
- **Browser:** full agent flow with reloads, manager view, tampered forms, direct API attacks with real tokens, three simultaneous moves, keyboard use, no overflow at 320, 390, 768 and 1280 px, axe accessibility scans, headers and cookies.

**Do the tests notice?** Five rules were broken on purpose, one at a time:

| Sabotage | Failing tests |
| --- | --- |
| Remove the ownership check | 1 |
| Leave Supabase's default table permissions | 10 |
| Allow Lead to Closed | 3 |
| Mark deals stale one day early | 5 |
| Use UTC days | 2 |

The database suite stubs Supabase's roles and `auth.uid()`. The browser suite uses the real services, which covers that gap.

**Not tested:** Safari and Firefox, screen readers by hand, load.

## Hosted checks

_To be completed after deployment._
