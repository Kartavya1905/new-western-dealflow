"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-2xl font-bold">This page could not load</h1>
      <p className="mt-2 text-muted">Your saved deals are not affected. Try again, and if it keeps happening, check back in a few minutes.</p>
      <button className="btn btn-primary mt-6" onClick={reset}>Try again</button>
    </main>
  );
}
