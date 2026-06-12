import { Bike } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function ActivityPage() {
  return (
    <EmptyState
      icon={Bike}
      title="Aún no hay actividades"
      description="Aquí registrarás pádel, senderismo, gimnasio o cualquier actividad, con duración e intensidad, y verás tu frecuencia semanal. Disponible en la iteración 4."
    />
  );
}
