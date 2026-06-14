"use client";

import { ChevronLeft, ChevronRight, PartyPopper, X } from "lucide-react";
import { useRef, useState } from "react";
import type { Food } from "@/features/foods/api";
import {
  formatKcal,
  recipeCaloriesPerServing,
  recipeTotalCalories,
} from "@/features/foods/calories";
import { unitLabels } from "@/features/foods/schemas";
import { RecipeApiError, type Recipe } from "@/features/recipes/api";
import { averageStars } from "@/features/recipes/ratings";
import { RecipeImage } from "@/features/recipes/recipe-image";
import { StarRating, StarsDisplay } from "@/features/recipes/recipe-stars";

interface RecipeViewerProps {
  recipe: Recipe;
  foodsById: Map<string, Food>;
  onClose: () => void;
  /** Persists a rating; resolves when saved so the viewer can close. */
  onRate: (stars: number, note: string | null) => Promise<void>;
}

/** Sticky bottom controls clear the bottom nav (min-h-14 + safe area). */
const STICKY_BOTTOM = "bottom-[calc(3.5rem+env(safe-area-inset-bottom))]";

export function RecipeViewer({ recipe, foodsById, onClose, onRate }: RecipeViewerProps) {
  const stepCount = recipe.steps.length;
  // 0 = preparación · 1..stepCount = pasos · stepCount + 1 = enhorabuena.
  const lastIndex = stepCount + 1;
  const [index, setIndex] = useState(0);
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const onCongrats = index === lastIndex;

  function goNext() {
    setIndex((current) => Math.min(current + 1, lastIndex));
  }
  function goPrev() {
    setIndex((current) => Math.max(current - 1, 0));
  }

  function onTouchStart(event: React.TouchEvent) {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }
  function onTouchEnd(event: React.TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) {
      return;
    }
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) <= Math.abs(dy)) {
      return;
    }
    // Drag right → next step, drag left → previous (no skipping the survey).
    if (dx > 0 && !onCongrats) {
      goNext();
    } else if (dx < 0) {
      goPrev();
    }
  }

  const perServing = (() => {
    const resolved = recipe.ingredients.map((item) => {
      const food = foodsById.get(item.foodId);
      return {
        unit: food?.unit ?? "gr",
        caloriesReference: food?.caloriesReference ?? null,
        quantity: item.quantity,
      };
    });
    return recipeCaloriesPerServing(recipeTotalCalories(resolved), recipe.servings);
  })();

  const average = averageStars(recipe.ratings);

  async function finish() {
    setError(null);
    setSaving(true);
    try {
      await onRate(stars, note.trim() === "" ? null : note.trim());
    } catch (caught) {
      setError(
        caught instanceof RecipeApiError && caught.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar la valoración. Inténtalo de nuevo más tarde.",
      );
      setSaving(false);
    }
  }

  // Progress label + remaining steps (shown at the top).
  const progressLabel = onCongrats
    ? "¡Terminado!"
    : index === 0
      ? "Preparación"
      : `Paso ${index} de ${stepCount}`;
  const remaining = onCongrats ? 0 : stepCount - index;

  return (
    <div className="flex flex-1 flex-col">
      {/* Header with progress and close */}
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <p className="text-base font-semibold">{recipe.name}</p>
            <p className="text-xs text-muted">
              {progressLabel}
              {!onCongrats && remaining > 0
                ? ` · quedan ${remaining} ${remaining === 1 ? "paso" : "pasos"}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Salir de la receta"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-muted"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
        {/* Segmented progress: preparación + un segmento por paso. */}
        <div className="flex gap-1" aria-hidden>
          {Array.from({ length: stepCount + 1 }).map((_, segment) => (
            <span
              key={segment}
              className={`h-1.5 flex-1 rounded-full ${
                segment <= index ? "bg-primary" : "bg-surface-raised"
              }`}
            />
          ))}
        </div>
      </div>

      <div
        className="flex flex-1 flex-col gap-4 px-4 pb-4"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {index === 0 ? (
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              {recipe.servings !== null ? (
                <span>
                  {recipe.servings} {recipe.servings === 1 ? "ración" : "raciones"}
                </span>
              ) : null}
              {recipe.prepMinutes !== null ? <span>{recipe.prepMinutes} min</span> : null}
              {perServing !== null ? <span>{formatKcal(perServing)} / ración</span> : null}
              {average !== null ? (
                <span className="inline-flex items-center gap-1">
                  <StarsDisplay value={average} />
                  {average.toFixed(1)} ({recipe.ratings.length})
                </span>
              ) : null}
            </div>
            {recipe.description ? <p className="text-sm">{recipe.description}</p> : null}
            <div>
              <h3 className="mb-2 text-sm font-semibold">Ingredientes</h3>
              {recipe.ingredients.length === 0 ? (
                <p className="text-sm text-muted">Esta receta no tiene ingredientes.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {recipe.ingredients.map((item) => {
                    const food = foodsById.get(item.foodId);
                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between rounded-lg bg-surface-raised px-3 py-2 text-sm"
                      >
                        <span>{food?.name ?? "Alimento"}</span>
                        <span className="text-muted">
                          {item.quantity} {food ? unitLabels[food.unit] : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        ) : null}

        {index >= 1 && index <= stepCount ? (
          <section className="flex flex-col gap-3">
            {recipe.steps[index - 1].imagePath ? (
              <RecipeImage
                path={recipe.steps[index - 1].imagePath as string}
                alt={`Foto del paso ${index}`}
                className="h-48 w-full rounded-lg object-cover"
              />
            ) : null}
            <p className="whitespace-pre-line text-base">
              {recipe.steps[index - 1].instruction ?? "Sin instrucciones para este paso."}
            </p>
          </section>
        ) : null}

        {onCongrats ? (
          <section className="flex flex-1 flex-col items-center gap-4 text-center">
            <PartyPopper aria-hidden className="size-12 text-primary" />
            <div>
              <h3 className="text-lg font-semibold">¡Enhorabuena!</h3>
              <p className="text-sm text-muted">
                Has terminado «{recipe.name}». ¿Qué tal ha salido?
              </p>
            </div>
            <StarRating value={stars} onChange={setStars} />
            <div className="flex w-full flex-col gap-1 text-left">
              <label htmlFor="ratingNote" className="text-sm font-medium">
                Observaciones (opcional)
              </label>
              <textarea
                id="ratingNote"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
                placeholder="Notas para la próxima vez…"
                className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
              />
            </div>
            {error ? (
              <p role="alert" className="w-full rounded-lg bg-danger/10 p-3 text-sm text-danger">
                {error}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>

      {/* Bottom controls (always reachable above the bottom nav). */}
      <div
        className={`sticky ${STICKY_BOTTOM} z-10 flex gap-2 border-t border-border bg-surface p-4`}
      >
        {!onCongrats ? (
          <>
            <button
              type="button"
              onClick={goPrev}
              disabled={index === 0}
              className="flex min-h-11 items-center gap-1 rounded-lg border border-border px-4 text-sm font-medium text-accent disabled:opacity-40"
            >
              <ChevronLeft aria-hidden className="size-4" />
              Anterior
            </button>
            <button
              type="button"
              onClick={goNext}
              className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg bg-primary px-4 text-sm font-medium text-white active:bg-primary-strong"
            >
              {index === stepCount ? "Finalizar" : "Siguiente"}
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={goPrev}
              disabled={saving}
              className="flex min-h-11 items-center gap-1 rounded-lg border border-border px-4 text-sm font-medium text-accent disabled:opacity-40"
            >
              <ChevronLeft aria-hidden className="size-4" />
              Atrás
            </button>
            <button
              type="button"
              onClick={() => void finish()}
              disabled={saving || stars === 0}
              className="min-h-11 flex-1 rounded-lg bg-primary px-4 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
            >
              {saving ? "Guardando…" : "Finalizar"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
