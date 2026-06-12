"use client";

import { CircleUserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const titles: Record<string, string> = {
  "/": "Resumen",
  "/food": "Alimentación",
  "/activity": "Deporte",
  "/sleep": "Sueño",
  "/health": "Salud",
  "/habits": "Hábitos",
  "/more": "Más",
  "/milestones": "Hitos",
  "/profile": "Perfil",
};

export function AppHeader() {
  const pathname = usePathname();
  const title = titles[pathname] ?? "Gessalud";

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex min-h-14 w-full max-w-md items-center justify-between px-4">
        <h1 className="text-lg font-semibold">{title}</h1>
        <Link
          href="/profile"
          aria-label="Perfil"
          className="flex size-11 items-center justify-center rounded-full text-muted aria-[current=page]:text-accent"
          aria-current={pathname === "/profile" ? "page" : undefined}
        >
          <CircleUserRound aria-hidden className="size-6" />
        </Link>
      </div>
    </header>
  );
}
