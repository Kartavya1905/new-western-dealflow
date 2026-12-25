# Deployment

No step needs an admin key outside the Supabase dashboard.

## 1. Supabase

1. Create a free project.
2. **Authentication > Sign In / Providers:** turn off "Allow new users to sign up".
3. **Authentication > Users > Add user**, with "Auto Confirm User": `daniel@dealflow.example`, `marcus@dealflow.example`, `priya@dealflow.example`. Use a new password that you use nowhere else.
4. **SQL Editor:** run [`supabase/hosted_setup.sql`](../supabase/hosted_setup.sql), then [`supabase/hosted_demo.sql`](../supabase/hosted_demo.sql).
5. Copy the project URL and the **publishable** key. Not the secret key.

## 2. Vercel

1. Import the GitHub repository. The defaults are correct.
2. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, then deploy.
3. Open `/api/health`. It should return `{"status":"ok"}`.

`vercel.json` schedules a daily health check, which also keeps the free database from pausing.

## Restoring the demo

In the Supabase SQL Editor:

```sql
select private.reset_demo_data();
```

This deletes every change made in the demo. Deal links stay the same. Run it on the day of submission, so the dates are current.

## Rolling back

In Vercel, promote the previous deployment. The database is not affected.
