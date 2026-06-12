import { Utensils } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function FoodPage() {
  return (
    <EmptyState
      icon={Utensils}
      title="Aún no hay registros de alimentación"
      description="Aquí registrarás comidas, bebidas y el azúcar líquido del día para descubrir tus patrones. Disponible en la iteración 5."
    />
  );
}
