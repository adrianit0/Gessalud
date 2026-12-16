import { Flame, Zap } from "lucide-react";
import type { QuickAddKind } from "@/features/diary/quick-add";

interface QuickAddMenuProps {
  onSelect: (kind: QuickAddKind) => void;
}

const options = [
  {
    kind: "food",
    label: "Registrar alimento",
    icon: Zap,
    circle: "bg-kcal",
  },
  {
    kind: "activity",
    label: "Registrar ejercicio",
    icon: Flame,
    circle: "bg-protein",
  },
] as const;

/**
 * Content of the bottom bar "+" sheet: quick log of a food (left) and of
 * physical activity (right). Both open in the diary.
 */
export function QuickAddMenu({ onSelect }: QuickAddMenuProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {options.map(({ kind, label, icon: Icon, circle }) => (
        <button
          key={kind}
          type="button"
          onClick={() => onSelect(kind)}
          className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl bg-surface-raised p-4 text-center active:bg-border"
        >
          <span className={`flex size-12 items-center justify-center rounded-full ${circle}`}>
            <Icon aria-hidden className="size-6 text-background" strokeWidth={2.5} />
          </span>
          <span className="text-base font-medium">{label}</span>
        </button>
      ))}
    </div>
  );
}
