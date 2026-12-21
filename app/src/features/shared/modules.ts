import {
  ArrowDownUp,
  Bike,
  BookOpen,
  ChartColumn,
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
  type LucideIcon,
} from "lucide-react";

/** A mini app listed in "Más" (Diario and Resumen live in the bottom bar). */
export interface AppModule {
  href: string;
  label: string;
  /** Shorter name for the favourites bar, when the label is long. */
  shortLabel?: string;
  icon: LucideIcon;
  /** Icon colours: background tint + text colour. */
  tone: string;
}

// "Hitos" lives right above "Perfil" (owner's decision, It-3). The food domain
// comes first; meals are logged in the Diario tab (It-8 replaced /food). Salud
// and Hábitos moved here when the bar kept only Diario, Resumen and Más.
// «Gimnasio» (It-19) follows Deporte; «Mis deportes» changed its icon to it.
export const appModules: AppModule[] = [
  { href: "/recipes", label: "Recetas", icon: BookOpen, tone: "bg-protein/15 text-protein" },
  { href: "/foods", label: "Mis alimentos", icon: Salad, tone: "bg-success/15 text-success" },
  { href: "/scanner", label: "Escáner", icon: ScanBarcode, tone: "bg-warning/15 text-warning" },
  { href: "/saved-meals", label: "Mis comidas", icon: Soup, tone: "bg-warning/15 text-warning" },
  { href: "/goals", label: "Objetivos", icon: Target, tone: "bg-danger/15 text-danger" },
  { href: "/reports", label: "Informes", icon: ChartColumn, tone: "bg-kcal/15 text-kcal" },
  {
    href: "/data",
    label: "Importar y exportar",
    shortLabel: "Datos",
    icon: ArrowDownUp,
    tone: "bg-muted/15 text-muted",
  },
  {
    href: "/shopping",
    label: "Lista de la compra",
    shortLabel: "Compra",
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
