"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Menu({ item }: { item: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Menu utama" className="flex gap-1 overflow-x-auto border-b p-2 md:w-52 md:flex-col md:border-r md:border-b-0">
      {item.map((m) => {
        const aktif = path === m.href || path.startsWith(`${m.href}/`);
        return (
          <Link
            key={m.href}
            href={m.href}
            aria-current={aktif ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center rounded-lg px-3 ${aktif ? "bg-muted font-semibold" : "hover:bg-muted"}`}
          >
            {m.label}
          </Link>
        );
      })}
    </nav>
  );
}
