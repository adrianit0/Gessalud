import { describe, expect, it } from "vitest";
import { todayIsoDate } from "@/lib/dates";
import { milestoneSchema } from "./schemas";

describe("milestoneSchema", () => {
  it("acepta un hito válido y normaliza la descripción vacía", () => {
    const result = milestoneSchema.safeParse({
      title: "Último refresco azucarado",
      occurredAt: todayIsoDate(),
      description: "  ",
    });
    expect(result.success).toBe(true);
    expect(result.data?.description).toBeNull();
  });

  it("exige el título", () => {
    const result = milestoneSchema.safeParse({
      title: " ",
      occurredAt: todayIsoDate(),
      description: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("El título es obligatorio");
  });

  it("rechaza fechas futuras", () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const day = String(tomorrow.getDate()).padStart(2, "0");
    const result = milestoneSchema.safeParse({
      title: "Hito",
      occurredAt: `${tomorrow.getFullYear()}-${month}-${day}`,
      description: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("La fecha no puede ser futura");
  });
});
