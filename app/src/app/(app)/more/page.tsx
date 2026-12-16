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
  ShoppingCart,
  Soup,
  Sprout,
  Target,
} from "lucide-react";
import Link from "next/link";

// "Hitos" lives right above "Perfil" (owner's decision, It-3). The food domain
// comes first; meals are logged in the Diario tab (It-8 replaced /food). Salud
// and Hábitos moved here when the bar kept only Diario, Resumen and Más.
const sections = [
  { href: "/recipes", label: "Recetas", icon: BookOpen },
  { href: "/foods", label: "Mis alimentos", icon: Salad },
  { href: "/saved-meals", label: "Mis comidas", icon: Soup },
  { href: "/goals", label: "Objetivos", icon: Target },
  { href: "/reports", label: "Informes", icon: ChartColumn },
  { href: "/data", label: "Importar y exportar", icon: ArrowDownUp },
  { href: "/shopping", label: "Lista de la compra", icon: ShoppingCart },
  { href: "/hydration", label: "Hidratación", icon: GlassWater },
  { href: "/activity", label: "Deporte", icon: Bike },
  { href: "/activity-types", label: "Mis deportes", icon: Dumbbell },
  { href: "/sleep", label: "Sueño", icon: MoonStar },
  { href: "/health", label: "Salud", icon: Heart },
  { href: "/habits", label: "Hábitos", icon: Sprout },
  { href: "/milestones", label: "Hitos", icon: Flag },
  { href: "/profile", label: "Perfil", icon: CircleUserRound },
];

export default function MorePage() {
  return (
    <nav aria-label="Más secciones" className="flex flex-col gap-2 p-4">
      {sections.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-surface px-4"
        >
          <Icon aria-hidden className="size-5 text-accent" />
          <span className="flex-1 text-sm font-medium">{label}</span>
          <ChevronRight aria-hidden className="size-4 text-muted" />
        </Link>
      ))}
    </nav>
  );
}
