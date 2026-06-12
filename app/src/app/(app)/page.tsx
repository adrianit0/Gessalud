import { LayoutDashboard } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function DashboardPage() {
  return (
    <EmptyState
      icon={LayoutDashboard}
      title="Aún no hay nada que resumir"
      description="Cuando registres tu peso, sueño, actividad o hábitos, aquí verás tu estado general y tu progreso de un vistazo. El primer registro llega en la iteración 2 (peso e IMC)."
    />
  );
}
