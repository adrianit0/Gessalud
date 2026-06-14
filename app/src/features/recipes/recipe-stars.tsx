"use client";

import { Star } from "lucide-react";

interface StarsDisplayProps {
  /** Average value 0-5; nearest half is shown as filled. */
  value: number;
  className?: string;
}

/** Read-only star row (recipe card / prep screen). Rounds to the nearest star. */
export function StarsDisplay({ value, className }: StarsDisplayProps) {
  const filled = Math.round(value);
  return (
    <span className={`inline-flex items-center gap-0.5 ${className ?? ""}`} aria-hidden>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`size-3.5 ${star <= filled ? "fill-warning text-warning" : "text-muted"}`}
        />
      ))}
    </span>
  );
}

interface StarRatingProps {
  value: number;
  onChange: (stars: number) => void;
}

/** Interactive 1-5 star picker for the post-cooking survey. */
export function StarRating({ value, onChange }: StarRatingProps) {
  return (
    <div role="radiogroup" aria-label="Valoración en estrellas" className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} ${star === 1 ? "estrella" : "estrellas"}`}
          onClick={() => onChange(star)}
          className="flex size-11 items-center justify-center"
        >
          <Star
            className={`size-7 ${star <= value ? "fill-warning text-warning" : "text-muted"}`}
          />
        </button>
      ))}
    </div>
  );
}
