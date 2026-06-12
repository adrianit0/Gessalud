import { Sprout } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function HabitsPage() {
  return (
    <EmptyState
      icon={Sprout}
      title="Aún no hay hábitos en seguimiento"
      description="Aquí crearás hábitos con su racha de días, registrarás recaídas y riesgos, y celebrarás tus hitos. Disponible en la iteración 3."
    />
  );
}
