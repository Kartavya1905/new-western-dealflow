"use client";

import { useActionState } from "react";
import { signIn, type FormState } from "@/app/actions";
import { Field, Message } from "./deal-forms";

export function SignInForm() {
  const [state, run, pending] = useActionState(signIn, { status: "idle" } as FormState);
  return (
    <form action={run} className="mt-8 space-y-4">
      <Field label="Email" name="email" state={state}>
        {(p) => <input {...p} type="email" required autoComplete="username" maxLength={254} />}
      </Field>
      <Field label="Password" name="password" state={state}>
        {(p) => <input {...p} type="password" required autoComplete="current-password" maxLength={200} />}
      </Field>
      <Message state={state} />
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Signing in" : "Sign in"}</button>
    </form>
  );
}
