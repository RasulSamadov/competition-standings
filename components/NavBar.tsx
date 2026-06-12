"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/", label: "Ana səhifə" },
  { href: "/monitor", label: "Canlı" },
  { href: "/admin", label: "Admin" },
];

export function NavBar({ active }: { active?: string }) {
  return (
    <nav className="relative flex items-center gap-1 p-1 rounded-xl bg-surface/60 border border-line">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          className={cn(
            "relative z-10 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
            active === n.href ? "text-fg" : "text-muted hover:text-fg",
          )}
        >
          {active === n.href && (
            <motion.span
              layoutId="nav-pill"
              className="absolute inset-0 rounded-lg bg-surface-3 border border-line-strong -z-10"
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
            />
          )}
          {n.label}
        </Link>
      ))}
    </nav>
  );
}
