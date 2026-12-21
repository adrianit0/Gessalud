"use client";

import { Ellipsis, LayoutDashboard, NotebookPen, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { quickAddRoute, requestQuickAdd, type QuickAddOption } from "@/features/diary/quick-add";
import { QuickAddMenu } from "@/features/diary/quick-add-menu";
import { QuickWater } from "@/features/hydration/quick-water";
import { QuickWeight } from "@/features/weight/quick-weight";

// Tabs: Diario (home), Resumen and Más (groups the rest of the modules), plus
// the "+" quick add button.
const tabs = [
  { href: "/", label: "Diario", icon: NotebookPen },
  { href: "/summary", label: "Resumen", icon: LayoutDashboard },
  { href: "/more", label: "Más", icon: Ellipsis },
];

// Routes reached from "Más" keep that tab highlighted.
const moreSection = [
  "/more",
  "/recipes",
  "/foods",
  "/scanner",
  "/saved-meals",
  "/goals",
  "/reports",
  "/data",
  "/shopping",
  "/hydration",
  "/activity",
  "/activity-types",
  "/gym",
  "/gym-routines",
  "/gym-exercises",
  "/gym-workout",
  "/sleep",
  "/health",
  "/habits",
  "/milestones",
  "/profile",
];

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [sheet, setSheet] = useState<"menu" | "water" | "weight" | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  function isActive(href: string) {
    if (href === "/more") {
      return moreSection.includes(pathname);
    }
    return pathname === href;
  }

  /**
   * Water and weight open here; food and activity open in the diary (on the
   * viewed day, or today) and sleep in its page.
   */
  function handleQuickAdd(option: QuickAddOption) {
    if (option === "water" || option === "weight") {
      setSheet(option);
      return;
    }
    setSheet(null);
    requestQuickAdd(option);
    const route = quickAddRoute(option);
    if (pathname !== route) {
      router.push(route);
    }
  }

  function openHydration() {
    setSheet(null);
    router.push("/hydration");
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="sticky bottom-0 border-t border-border/50 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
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
            onClick={() => setSheet("menu")}
            aria-label="Registro rápido"
            aria-haspopup="dialog"
            className="flex size-14 items-center justify-center rounded-full bg-primary text-foreground shadow-lg active:bg-primary-strong"
          >
            <Plus aria-hidden className="size-7" strokeWidth={2.5} />
          </button>
        </li>
      </ul>

      {sheet === "menu" ? (
        <BottomSheet title="Registro rápido" onClose={closeSheet}>
          <QuickAddMenu onSelect={handleQuickAdd} />
        </BottomSheet>
      ) : null}
      {sheet === "water" ? (
        <BottomSheet title="Registrar agua" onClose={closeSheet}>
          <QuickWater onConfigure={openHydration} />
        </BottomSheet>
      ) : null}
      {sheet === "weight" ? (
        <BottomSheet title="Registrar peso" onClose={closeSheet}>
          <QuickWeight onSaved={closeSheet} />
        </BottomSheet>
      ) : null}
    </nav>
  );
}
