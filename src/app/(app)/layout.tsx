import Link from "next/link";
import { signOut } from "@/app/actions";
import { NavLink } from "@/components/nav-link";
import { requireViewer } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-10 focus:bg-surface focus:p-3">
        Skip to content
      </a>
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 sm:px-6">
          <Link href="/" className="flex min-h-12 items-center text-lg font-bold tracking-tight">DealFlow</Link>
          <nav aria-label="Main" className="order-3 -ml-3 flex w-full sm:order-none sm:w-auto">
            <NavLink href="/">{viewer.role === "manager" ? "Overview" : "Today"}</NavLink>
            <NavLink href="/pipeline">Pipeline</NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span>
              {viewer.fullName}
              <span className="hidden text-white/80 sm:inline">, {viewer.role === "manager" ? "sales manager" : "agent"}</span>
            </span>
            <form action={signOut}>
              <button className="min-h-11 cursor-pointer px-2 font-semibold underline underline-offset-4">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-sm text-muted sm:px-6">
        Demo with synthetic data. Deal values are potential amounts, not revenue. All dates are Central Time.
      </footer>
    </>
  );
}
