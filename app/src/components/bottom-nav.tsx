"use client";

import { Heart, LayoutDashboard, Menu, Sprout } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Initial tab set (T-10): Resumen, Salud, Hábitos y Más (agrupa Alimentación,
// Deporte, Sueño y Perfil hasta que tengan entidad propia). Máximo 5 ítems.
const tabs = [
  { href: "/", label: "Resumen", icon: LayoutDashboard },
  { href: "/health", label: "Salud", icon: Heart },
  { href: "/habits", label: "Hábitos", icon: Sprout },
  { href: "/more", label: "Más", icon: Menu },
];

// Routes reached from "Más" keep that tab highlighted.
const moreSection = [
  "/more",
  "/food",
  "/recipes",
  "/foods",
  "/shopping",
  "/hydration",
  "/activity",
  "/sleep",
  "/milestones",
  "/profile",
];

export function BottomNav() {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/more") {
      return moreSection.includes(pathname);
    }
    return pathname === href;
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="sticky bottom-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex w-full max-w-md">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${
                  active ? "font-semibold text-accent" : "font-medium text-muted"
                }`}
              >
                {/* Active state uses color + weight + underline bar (RAC-04). */}
                <span
                  aria-hidden
                  className={`h-0.5 w-8 rounded-full ${active ? "bg-accent" : "bg-transparent"}`}
                />
                <Icon aria-hidden className="size-5" strokeWidth={active ? 2.5 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
