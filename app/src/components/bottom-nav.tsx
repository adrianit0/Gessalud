"use client";

import { Ellipsis, LayoutDashboard, NotebookPen, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { requestQuickAdd, type QuickAddKind } from "@/features/diary/quick-add";
import { QuickAddMenu } from "@/features/diary/quick-add-menu";

// Tabs: Diario, Resumen and Más (groups the rest of the modules), plus the
// "+" quick add button.
const tabs = [
  { href: "/diary", label: "Diario", icon: NotebookPen },
  { href: "/", label: "Resumen", icon: LayoutDashboard },
  { href: "/more", label: "Más", icon: Ellipsis },
];

// Routes reached from "Más" keep that tab highlighted.
const moreSection = [
  "/more",
  "/recipes",
  "/foods",
  "/saved-meals",
  "/data",
  "/shopping",
  "/hydration",
  "/activity",
  "/activity-types",
  "/sleep",
  "/health",
  "/habits",
  "/milestones",
  "/profile",
];

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const closeQuickAdd = useCallback(() => setIsQuickAddOpen(false), []);

  function isActive(href: string) {
    if (href === "/more") {
      return moreSection.includes(pathname);
    }
    return pathname === href;
  }

  /** The diary opens the chosen form (on the viewed day, or today). */
  function handleQuickAdd(kind: QuickAddKind) {
    setIsQuickAddOpen(false);
    requestQuickAdd(kind);
    if (pathname !== "/diary") {
      router.push("/diary");
    }
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="sticky bottom-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex w-full max-w-md items-center">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${
                  active ? "font-semibold text-foreground" : "font-medium text-muted"
                }`}
              >
                <Icon aria-hidden className="size-6" strokeWidth={active ? 2.5 : 2} />
                {label}
                {/* Active state uses color + weight + underline bar (RAC-04). */}
                <span
                  aria-hidden
                  className={`h-0.5 w-6 rounded-full ${active ? "bg-accent" : "bg-transparent"}`}
                />
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={() => setIsQuickAddOpen(true)}
            aria-label="Registro rápido"
            aria-haspopup="dialog"
            className="flex size-14 items-center justify-center rounded-full bg-primary text-foreground shadow-lg active:bg-primary-strong"
          >
            <Plus aria-hidden className="size-7" strokeWidth={2.5} />
          </button>
        </li>
      </ul>

      {isQuickAddOpen ? (
        <BottomSheet title="Registro rápido" onClose={closeQuickAdd}>
          <QuickAddMenu onSelect={handleQuickAdd} />
        </BottomSheet>
      ) : null}
    </nav>
  );
}
