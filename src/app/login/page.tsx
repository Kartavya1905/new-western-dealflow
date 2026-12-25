import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/sign-in-form";
import { findViewer } from "@/lib/data";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await findViewer()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">DealFlow</h1>
      <p className="mt-1 text-muted">Know which deals need action before opportunities slip away.</p>
      <SignInForm />
      <p className="mt-6 text-sm text-muted">This is a demo with synthetic data. Reviewers received sign-in details with the submission.</p>
    </main>
  );
}
