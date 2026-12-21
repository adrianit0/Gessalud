"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFavoriteModules } from "@/features/shared/favorites";

/**
 * Shortcuts to the favourite mini apps of "Más", under the header title on
 * every page. Hidden while there are none; scrolls sideways when they do not
 * fit. Starred and removed from "Más" (local only).
 */
export function FavoritesBar() {
  const pathname = usePathname();
  const favorites = useFavoriteModules();

  if (favorites.length === 0) {
    return null;
  }

  return (
    <nav aria-label="Favoritos" className="mx-auto w-full max-w-md">
      <ul className="flex gap-2 overflow-x-auto px-4 pb-2">
        {favorites.map(({ href, label, shortLabel, icon: Icon, tone }) => {
          const current = pathname === href;
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-label={label}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-medium ${
                  current ? "border-accent bg-accent/15" : "border-border bg-surface/80"
                }`}
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full ${tone}`}
                >
                  <Icon aria-hidden className="size-4" />
                </span>
                <span aria-hidden>{shortLabel ?? label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
