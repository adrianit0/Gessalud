"use client";

import {
  ArrowDownUp,
  Bike,
  BookOpen,
  ChartColumn,
  ChevronRight,
  CircleUserRound,
  Dumbbell,
  Flag,
  GlassWater,
  Heart,
  MoonStar,
  Salad,
  ScanBarcode,
  ShoppingCart,
  SlidersHorizontal,
  Soup,
  Sprout,
  Target,
} from "lucide-react";
import Link from "next/link";
import { ActiveWorkoutNotice } from "@/features/gym/active-workout-notice";
import { useActiveWorkout } from "@/features/gym/hooks";

// "Hitos" lives right above "Perfil" (owner's decision, It-3). The food domain
// comes first; meals are logged in the Diario tab (It-8 replaced /food). Salud
// and Hábitos moved here when the bar kept only Diario, Resumen and Más.
// «Gimnasio» (It-19) follows Deporte; «Mis deportes» changed its icon to it.
const sections = [
  { href: "/recipes", label: "Recetas", icon: BookOpen, tone: "bg-protein/15 text-protein" },
  { href: "/foods", label: "Mis alimentos", icon: Salad, tone: "bg-success/15 text-success" },
  { href: "/scanner", label: "Escáner", icon: ScanBarcode, tone: "bg-warning/15 text-warning" },
  { href: "/saved-meals", label: "Mis comidas", icon: Soup, tone: "bg-warning/15 text-warning" },
  { href: "/goals", label: "Objetivos", icon: Target, tone: "bg-danger/15 text-danger" },
  { href: "/reports", label: "Informes", icon: ChartColumn, tone: "bg-kcal/15 text-kcal" },
  {
    href: "/data",
    label: "Importar y exportar",
    icon: ArrowDownUp,
    tone: "bg-muted/15 text-muted",
  },
  {
    href: "/shopping",
    label: "Lista de la compra",
    icon: ShoppingCart,
    tone: "bg-carbs/15 text-carbs",
  },
  { href: "/hydration", label: "Hidratación", icon: GlassWater, tone: "bg-kcal/15 text-kcal" },
  { href: "/activity", label: "Deporte", icon: Bike, tone: "bg-protein/15 text-protein" },
  { href: "/gym", label: "Gimnasio", icon: Dumbbell, tone: "bg-carbs/15 text-carbs" },
  {
    href: "/activity-types",
    label: "Mis deportes",
    icon: SlidersHorizontal,
    tone: "bg-warning/15 text-warning",
  },
  { href: "/sleep", label: "Sueño", icon: MoonStar, tone: "bg-fat/15 text-fat" },
  { href: "/health", label: "Salud", icon: Heart, tone: "bg-danger/15 text-danger" },
  { href: "/habits", label: "Hábitos", icon: Sprout, tone: "bg-success/15 text-success" },
  { href: "/milestones", label: "Hitos", icon: Flag, tone: "bg-fat/15 text-fat" },
  { href: "/profile", label: "Perfil", icon: CircleUserRound, tone: "bg-accent/15 text-accent" },
];

export default function MorePage() {
  // A workout left open shows its notice here too (It-19, §7.4).
  const active = useActiveWorkout();

  return (
    <nav aria-label="Más secciones" className="flex flex-col gap-2 p-4">
      <ActiveWorkoutNotice />
      {sections.map(({ href, label, icon: Icon, tone }) => (
        <Link
          key={href}
          href={href}
          className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-3"
        >
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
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
      ))}
    </nav>
  );
}
