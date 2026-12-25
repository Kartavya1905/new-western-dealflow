import Link from "next/link";
import { connection } from "next/server";

export default async function NotFound() {
  await connection();
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-2xl font-bold">Nothing here</h1>
      <p className="mt-2 text-muted">This page or deal does not exist, or it is not assigned to you.</p>
      <Link href="/" className="btn btn-primary mt-6">Go to my deals</Link>
    </main>
  );
}
