# Architecture

```mermaid
flowchart LR
  B[Browser] -- "pages, server actions<br/>HttpOnly session cookie" --> N[Next.js on Vercel]
  N -- "publishable key +<br/>the user's own token" --> G[Supabase API]
  G --> R{{Row Level Security}} --> D[(Postgres)]
  G --> F[4 write functions] --> D
  N --> A[Supabase Auth]
```

The browser never talks to Supabase. The server always acts as the signed-in user and has no admin key.

| Folder | Role |
| --- | --- |
| `src/domain` | Rules as pure functions: stages, attention, totals, input shapes. No framework, no clock. |
| `src/lib` | Server only: session, reads, formatting. |
| `src/app`, `src/components` | Pages, forms, server actions. |
| `supabase/migrations` | Schema, access control, write functions, demo data. |

## Data

```mermaid
erDiagram
  profiles ||--o{ deals : owns
  deals ||--o{ deal_activities : has
  profiles ||--o{ deal_activities : writes
```

- **profiles**: one per auth user, with the role. Only a database administrator can set it.
- **deals**: current state. Constraints guarantee that a next action always has a date, ended deals have none, and contracts have a closing date. Money is `numeric`.
- **deal_activities**: append-only history. Nobody can edit or delete it through the API.
- **private.stage_transitions**: the allowed moves, enforced by the database.

## Changing a deal

1. The server action checks the session and role, and validates input with Zod. Unknown fields are dropped.
2. It calls one database function with the user's token.
3. The function identifies the caller from the token, locks the deal, and checks role, ownership and change rate.
4. It checks that the deal is still in the stage the user saw, and that the move is allowed.
5. It updates the deal and appends history in the same transaction. Any failure undoes everything.
6. The page re-renders from the database.

## Attention rules

For active deals only. All flags that apply are shown; the first one decides the order.

| Order | Flag | Rule |
| --- | --- | --- |
| 1 | Overdue | The due day is before today |
| 2 | No next step | No action scheduled |
| 3 | Gone quiet | More days without activity than the stage allows: Lead 3, Evaluation 5, Offer sent 2, Negotiation 2, Under contract 3 |
| 4 | Due today | The due day is today |

Ties: most days overdue, then longest quiet, then larger value. Days are Central Time calendar days, computed from dates so daylight saving cannot shift them. "Slipping" in the manager view means any of the first three.

## When things fail

| Failure | Result |
| --- | --- |
| Two people or tabs move the same deal | One succeeds. The other is told the deal has already moved. |
| History cannot be written | The deal change is rolled back too. |
| Another agent's deal id is used | Same answer as an id that does not exist. |
| Database unreachable | Error page with retry. `/api/health` returns 503. |
| Signed-in user without a profile | Sees no data. |
