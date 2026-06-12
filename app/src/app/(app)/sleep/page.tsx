import { MoonStar } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function SleepPage() {
  return (
    <EmptyState
      icon={MoonStar}
      title="Aún no hay registros de sueño"
      description="Aquí registrarás tus horarios, despertares y la calidad de tu descanso, con la media de los últimos 7 días. Disponible en la iteración 4."
    />
  );
}
