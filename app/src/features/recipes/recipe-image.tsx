"use client";

import { ImageOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocalData } from "@/features/diary/local-data-provider";
import { recipeImageUrl } from "@/features/recipes/api";

interface RecipeImageProps {
  path: string;
  alt: string;
  className?: string;
}

/**
 * Renders a private recipe photo through a signed URL. The signed URL is
 * ephemeral (not app data), so resolving it on mount is fine under ADR-005.
 * A photo taken offline and not uploaded yet (It-10) is shown from the copy
 * kept on the device.
 */
export function RecipeImage({ path, alt, className }: RecipeImageProps) {
  const { db } = useLocalData();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    db.pendingUploads
      .get(path)
      .then((pending) => {
        if (pending) {
          objectUrl = URL.createObjectURL(pending.blob);
          return objectUrl;
        }
        return recipeImageUrl(path);
      })
      .then((signed) => {
        if (active) {
          if (signed) {
            setUrl(signed);
          } else {
            setFailed(true);
          }
        }
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      });
    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [db, path]);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-surface-raised text-muted ${className ?? ""}`}
      >
        <ImageOff aria-hidden className="size-6" />
      </div>
    );
  }

  if (!url) {
    return <div className={`animate-pulse bg-surface-raised ${className ?? ""}`} aria-hidden />;
  }

  // eslint-disable-next-line @next/next/no-img-element -- static export, no image optimizer
  return <img src={url} alt={alt} className={className} />;
}
