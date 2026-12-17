import { Flame, GlassWater, MoonStar, Scale, ScanBarcode, Zap } from "lucide-react";
import type { QuickAddOption } from "@/features/diary/quick-add";

interface QuickAddMenuProps {
  onSelect: (option: QuickAddOption) => void;
}

const main = [
  { option: "food", label: "Registrar alimento", icon: Zap, circle: "bg-kcal" },
  { option: "activity", label: "Registrar ejercicio", icon: Flame, circle: "bg-protein" },
] as const;

const secondary = [
  { option: "water", label: "Agua", icon: GlassWater, circle: "bg-carbs" },
  { option: "weight", label: "Peso", icon: Scale, circle: "bg-accent" },
  { option: "sleep", label: "Sueño", icon: MoonStar, circle: "bg-fat" },
  { option: "scan", label: "Escanear", icon: ScanBarcode, circle: "bg-warning" },
] as const;

/**
 * Content of the bottom bar "+" sheet: food (left) and physical activity
 * (right) as the main options, and water, weight, sleep and the barcode
 * scanner (It-16) below.
 */
export function QuickAddMenu({ onSelect }: QuickAddMenuProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        {main.map(({ option, label, icon: Icon, circle }) => (
          <button
            key={option}
            type="button"
            onClick={() => onSelect(option)}
            className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl bg-surface-raised p-4 text-center active:bg-border"
          >
            <span className={`flex size-12 items-center justify-center rounded-full ${circle}`}>
              <Icon aria-hidden className="size-6 text-background" strokeWidth={2.5} />
            </span>
            <span className="text-base font-medium">{label}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {secondary.map(({ option, label, icon: Icon, circle }) => (
          <button
            key={option}
            type="button"
            onClick={() => onSelect(option)}
            aria-label={
              option === "scan" ? "Escanear código de barras" : `Registrar ${label.toLowerCase()}`
            }
            className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl bg-surface-raised p-2 text-center active:bg-border"
          >
            <span className={`flex size-10 items-center justify-center rounded-full ${circle}`}>
              <Icon aria-hidden className="size-5 text-background" strokeWidth={2.5} />
            </span>
            <span className="text-sm font-medium">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
