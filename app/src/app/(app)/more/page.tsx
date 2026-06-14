import {
  Bike,
  BookOpen,
  ChevronRight,
  CircleUserRound,
  Flag,
  GlassWater,
  MoonStar,
  Salad,
  ShoppingCart,
  Utensils,
} from "lucide-react";
import Link from "next/link";

// "Hitos" lives right above "Perfil" (owner's decision, It-3). "Recetas",
// "Catálogo de alimentos", "Lista de la compra" e "Hidratación" sit right under
// "Alimentación" (It-5/It-6/It-7).
const sections = [
  { href: "/food", label: "Alimentación", icon: Utensils },
  { href: "/recipes", label: "Recetas", icon: BookOpen },
  { href: "/foods", label: "Catálogo de alimentos", icon: Salad },
  { href: "/shopping", label: "Lista de la compra", icon: ShoppingCart },
  { href: "/hydration", label: "Hidratación", icon: GlassWater },
  { href: "/activity", label: "Deporte", icon: Bike },
  { href: "/sleep", label: "Sueño", icon: MoonStar },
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
