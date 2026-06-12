import { Heart } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function HealthPage() {
  return (
    <div className="flex flex-1 flex-col">
      <EmptyState
        icon={Heart}
        title="Aún no hay registros de salud"
        description="Aquí registrarás tu peso con IMC automático y los síntomas que quieras vigilar. El registro de peso llega en la iteración 2."
      />
      <p className="px-8 pb-6 text-center text-xs text-muted">
        Gessalud no diagnostica: la información es orientativa. Consulta con un profesional
        sanitario si un síntoma persiste o empeora.
      </p>
    </div>
  );
}
