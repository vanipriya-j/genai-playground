"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Beaker,
  BookOpen,
  FlaskConical,
  GitCompare,
  Lock,
  Search,
  Settings,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const NAV = [
  { href: "/", label: "Overview", icon: FlaskConical },
  { href: "/knowledge-bases", label: "Knowledge Bases", icon: BookOpen },
  { href: "/labs/llm-vs-rag", label: "Lab 1: LLM vs RAG", icon: GitCompare },
  { href: "/labs/retrieval", label: "Lab 2: Retrieval Engineering", icon: Search },
  { href: "/labs/cag-vs-rag", label: "Lab 3: CAG vs RAG", icon: Beaker },
  { href: "/labs/permissions", label: "Lab 4: Permission-aware RAG", icon: Lock },
  { href: "/traces", label: "Query Traces", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)]">
      <div className="border-b border-[var(--border)] px-4 py-5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
          Systems Console
        </div>
        <div className="mt-1 font-[family-name:var(--font-display)] text-xl font-semibold tracking-tight text-[var(--foreground)]">
          GenAI Systems Lab
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
          Engineering playground for retrieval, grounding, and permissions.
        </p>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {NAV.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-[var(--accent-soft)] text-[var(--foreground)]"
                  : "text-[var(--muted)] hover:bg-[var(--panel-elevated)] hover:text-[var(--foreground)]",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-[var(--border)] p-4 text-xs text-[var(--muted)]">
        Milestone 2 · Retrieval engineering
      </div>
    </aside>
  );
}
