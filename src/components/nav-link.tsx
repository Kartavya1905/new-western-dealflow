"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const current = usePathname() === href;
  return (
    <Link href={href} aria-current={current ? "page" : undefined}
      className="flex min-h-11 items-center border-b-4 border-transparent px-3 pt-1 text-sm font-semibold text-white/85 hover:text-white aria-[current=page]:border-white aria-[current=page]:text-white">
      {children}
    </Link>
  );
}
