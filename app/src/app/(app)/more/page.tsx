"use client";

import { ChevronRight, Star } from "lucide-react";
import Link from "next/link";
import { ActiveWorkoutNotice } from "@/features/gym/active-workout-notice";
import { useActiveWorkout } from "@/features/gym/hooks";
import { toggleFavorite, useFavoriteRoutes } from "@/features/shared/favorites";
import { appModules } from "@/features/shared/modules";

export default function MorePage() {
  // A workout left open shows its notice here too (It-19, §7.4).
  const active = useActiveWorkout();
  // Starred modules show in the favourites bar at the top of the app (local only).
  const favorites = useFavoriteRoutes();

  return (
    <nav aria-label="Más secciones" className="flex flex-col gap-2 p-4">
      <ActiveWorkoutNotice />
      {appModules.map(({ href, label, icon: Icon, tone }) => {
        const isFavorite = favorites.includes(href);
        return (
          <div
            key={href}
            className="flex min-h-14 items-center rounded-2xl border border-border bg-surface"
          >
            <Link href={href} className="flex min-h-14 flex-1 items-center gap-3 pl-3">
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}
              >
                <Icon aria-hidden className="size-5" />
              </span>
              <span className="flex-1 text-sm font-medium">{label}</span>
              {href === "/gym" && active ? (
                <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">
                  En curso
                </span>
              ) : null}
              <ChevronRight aria-hidden className="size-4 text-muted" />
            </Link>
            <button
              type="button"
              onClick={() => toggleFavorite(href)}
              aria-pressed={isFavorite}
              aria-label={`${label}: ${isFavorite ? "quitar de favoritos" : "añadir a favoritos"}`}
              className={`flex size-12 shrink-0 items-center justify-center rounded-full ${
                isFavorite ? "text-warning" : "text-muted active:text-warning"
              }`}
            >
              <Star
                aria-hidden
                className="size-5"
                fill={isFavorite ? "currentColor" : "none"}
                strokeWidth={2.25}
              />
            </button>
          </div>
        );
      })}
    </nav>
  );
}
