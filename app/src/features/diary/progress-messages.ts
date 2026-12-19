import { formatKcalValue } from "@/features/diary/nutrition";
import type { Progress, ProgressEstimate } from "@/features/diary/progress";
import { ABSOLUTE_MIN_KCAL } from "@/features/diary/weight-plan";

/**
 * Texts of the progress report (It-18): positive and encouraging when it goes
 * well, assertive and direct when the intake is not healthy, never blaming
 * and never a diagnosis (constitution §4). Every estimate is approximate:
 * only weeks and the month are shown, never an exact date.
 */

export type ProgressTone = "success" | "info" | "warning" | "danger";

export interface ProgressMessage {
  tone: ProgressTone;
  title: string;
  paragraphs: string[];
  /** Where the card's button goes, if it has one. */
  action: { href: string; label: string } | null;
  /** Small print under the message (how it was calculated). */
  note: string | null;
}

const kg = (value: number) => value.toLocaleString("es-ES", { maximumFractionDigits: 1 });
const kcal = (value: number) => formatKcalValue(value);
/** Rounded to tens, for suggestions ("unas 150 kcal"). */
const kcalTens = (value: number) => formatKcalValue(Math.max(10, Math.round(value / 10) * 10));
const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString("es-ES")} ${count === 1 ? one : many}`;

function monthOf(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    month: "long",
    year: "numeric",
  });
}

/** "unas 12 semanas (hacia marzo de 2027)"; days under two weeks. */
export function timeLeftText(estimate: Pick<ProgressEstimate, "daysLeft" | "arrivalDate">): string {
  const time =
    estimate.daysLeft < 14
      ? estimate.daysLeft === 1
        ? "1 día"
        : `unos ${plural(estimate.daysLeft, "día", "días")}`
      : `unas ${plural(Math.round(estimate.daysLeft / 7), "semana", "semanas")}`;
  return `${time} (hacia ${monthOf(estimate.arrivalDate)})`;
}

function lostText(lostKg: number | null): string | null {
  return lostKg !== null && lostKg >= 0.1
    ? `Ya llevas ${kg(lostKg)} kg menos desde que empezaste el plan.`
    : null;
}

function averageText(days: number, averageKcal: number): string {
  return `En los últimos ${days} días tu media es de ${kcal(averageKcal)} kcal`;
}

const weightLink = { href: "/health", label: "Registrar mi peso" };

const estimateKinds = new Set<Progress["kind"]>(["ahead", "onTrack", "behind", "stalled"]);

export function progressMessage(progress: Progress): ProgressMessage {
  const message = baseMessage(progress);
  if (!estimateKinds.has(progress.kind) || !("weightSource" in progress)) {
    return { ...message, note: null };
  }
  return {
    ...message,
    note:
      progress.weightSource === "plan"
        ? `Calculado con tu peso de inicio del plan (${kg(progress.currentWeightKg)} kg): registra tu peso para afinar la estimación.`
        : `Calculado con tu último peso (${kg(progress.currentWeightKg)} kg) y los ${progress.days} últimos días registrados, sin contar hoy.`,
  };
}

function baseMessage(progress: Progress): Omit<ProgressMessage, "note"> {
  switch (progress.kind) {
    case "noPlan":
      return {
        tone: "info",
        title: "Calcula tu objetivo para ver tu progreso",
        paragraphs: [
          "Con un objetivo en «Objetivos», aquí verás cuánto te queda para llegar a tu peso y si vas según lo previsto.",
        ],
        action: { href: "/goals", label: "Ir a Objetivos" },
      };

    case "needDays": {
      const missing = progress.required - progress.days;
      return {
        tone: "info",
        title: "Aún faltan días para tu informe de progreso",
        paragraphs: [
          `Para estimar tu progreso hacen falta al menos ${progress.required} días seguidos registrados, sin contar hoy (el día aún no ha terminado).`,
          progress.days === 0
            ? "Ayer no tiene registros: si comiste algo, apúntalo en el diario y empieza la cuenta."
            : `Llevas ${plural(progress.days, "día", "días")}: te ${missing === 1 ? "falta" : "faltan"} ${plural(missing, "día", "días")}. ¡Sigue registrando!`,
        ],
        action: null,
      };
    }

    case "unhealthy": {
      const dietReasons = progress.reasons.filter((reason) => reason !== "weightTrend");
      const paragraphs: string[] = [];
      if (dietReasons.length > 0 && progress.averageKcal < ABSOLUTE_MIN_KCAL) {
        paragraphs.push(
          `Una media de ${kcal(progress.averageKcal)} kcal es tan baja que lo más probable es que falten comidas por registrar.`,
        );
      }
      if (progress.reasons.includes("minKcal")) {
        paragraphs.push(
          `${averageText(progress.days, progress.averageKcal)}, por debajo del mínimo saludable de ${kcal(progress.minKcal)} kcal.`,
        );
      } else if (dietReasons.length > 0) {
        paragraphs.push(
          `${averageText(progress.days, progress.averageKcal)}: un déficit de unas ${kcal(progress.dailyDeficit)} kcal diarias, por encima del máximo prudente de ${kcal(progress.maxDeficit)} kcal.`,
        );
      }
      if (progress.reasons.includes("weightTrend")) {
        paragraphs.push(
          "Tu peso de las últimas semanas baja más de un 1 % por semana, más rápido de lo saludable. Comprueba también que lo pesas en las mismas condiciones (misma báscula, a la misma hora).",
        );
      }
      paragraphs.push("Por eso no te damos estimaciones de tiempo.");
      if (dietReasons.length > 0) {
        paragraphs.push(
          `Si te falta algo por apuntar, registra todo lo que comes con sus cantidades. Si de verdad estás comiendo así, come más hasta acercarte a tu objetivo de ${kcal(progress.averageGoalKcal)} kcal.`,
        );
      }
      paragraphs.push(
        "Si te cuesta, o tienes dudas, consulta con tu médico o con un dietista-nutricionista: te ayudarán a hacerlo de forma segura.",
      );
      return {
        tone: "danger",
        title:
          dietReasons.length > 0
            ? "Tu ingesta está muy por debajo de lo saludable"
            : "Estás perdiendo peso demasiado rápido",
        paragraphs,
        action: null,
      };
    }

    case "reached":
      return {
        tone: "success",
        title: "¡Has llegado a tu peso objetivo!",
        paragraphs: [
          `Pesas ${kg(progress.currentWeightKg)} kg y tu objetivo era ${kg(progress.targetWeightKg)} kg. Enhorabuena: es el resultado de tu constancia.`,
          "Recalcula tu objetivo en «Objetivos» para pasar a mantener tu peso.",
        ],
        action: { href: "/goals", label: "Ir a Objetivos" },
      };

    case "maintenance": {
      const average = averageText(progress.days, progress.averageKcal);
      const difference = kcal(Math.abs(progress.differenceKcal));
      if (progress.band === "steady") {
        return {
          tone: "success",
          title: "¡Mantienes tu peso según el plan!",
          paragraphs: [
            `${average}, en línea con tu objetivo de ${kcal(progress.averageGoalKcal)} kcal. ¡Buen trabajo!`,
          ],
          action: null,
        };
      }
      return {
        tone: "info",
        title:
          progress.band === "above"
            ? "Comes algo más de lo que necesitas para mantener"
            : "Comes algo menos de lo previsto para mantener",
        paragraphs: [
          `${average}, ${difference} kcal ${progress.band === "above" ? "por encima" : "por debajo"} de tu objetivo de ${kcal(progress.averageGoalKcal)} kcal.`,
          "Si quieres mantener tu peso, acércate poco a poco a tu objetivo. Vas bien registrando cada día.",
        ],
        action: null,
      };
    }

    case "ahead": {
      const saved =
        progress.daysSaved >= 1
          ? `: ${plural(progress.daysSaved, "día", "días")} antes que siguiendo el plan al pie de la letra`
          : "";
      return {
        tone: "success",
        title: "¡Enhorabuena! Vas mejor de lo previsto",
        paragraphs: [
          ...[lostText(progress.lostKg)].filter((text): text is string => text !== null),
          `${averageText(progress.days, progress.averageKcal)}, ${kcal(Math.abs(progress.differenceKcal))} kcal por debajo de tu objetivo.`,
          `A este ritmo te quedan ${timeLeftText(progress)} para llegar a ${kg(progress.targetWeightKg)} kg${saved}.`,
          "Mantén este ritmo sin recortar más: tu plan ya tiene un margen prudente.",
        ],
        action: progress.weightSource === "plan" ? weightLink : null,
      };
    }

    case "onTrack":
      return {
        tone: "success",
        title: "¡Vas según el plan!",
        paragraphs: [
          ...[lostText(progress.lostKg)].filter((text): text is string => text !== null),
          `${averageText(progress.days, progress.averageKcal)}, en línea con tu objetivo de ${kcal(progress.averageGoalKcal)} kcal.`,
          `Si sigues así, te quedan ${timeLeftText(progress)} para llegar a ${kg(progress.targetWeightKg)} kg. ¡Buen trabajo!`,
        ],
        action: progress.weightSource === "plan" ? weightLink : null,
      };

    case "behind": {
      const extra =
        progress.extraDays >= 1
          ? `, ${plural(progress.extraDays, "día", "días")} más de lo previsto`
          : "";
      return {
        tone: "info",
        title: "Vas por buen camino, aunque algo más despacio",
        paragraphs: [
          ...[lostText(progress.lostKg)].filter((text): text is string => text !== null),
          `${averageText(progress.days, progress.averageKcal)}, ${kcal(progress.differenceKcal)} kcal por encima de tu objetivo de ${kcal(progress.averageGoalKcal)} kcal.`,
          `A este ritmo te quedan ${timeLeftText(progress)} para llegar a ${kg(progress.targetWeightKg)} kg${extra}.`,
          `Recortar unas ${kcalTens(progress.differenceKcal)} kcal al día te devolvería al plan. Cada día que registras cuenta: ¡no lo dejes!`,
        ],
        action: progress.weightSource === "plan" ? weightLink : null,
      };
    }

    case "stalled": {
      const lost = lostText(progress.lostKg);
      return {
        tone: "warning",
        title: "Con lo que comes ahora no se estima pérdida de peso",
        paragraphs: [
          `${averageText(progress.days, progress.averageKcal)}, ${kcal(progress.differenceKcal)} kcal por encima de tu objetivo de ${kcal(progress.averageGoalKcal)} kcal.`,
          lost
            ? `No pasa nada: un mal tramo no borra lo conseguido. ${lost}`
            : "No pasa nada: un mal tramo no borra lo que ya has hecho.",
          `Prueba a bajar poco a poco, empezando por unas ${kcalTens(Math.min(progress.differenceKcal, 200))} kcal al día, hasta acercarte a tu objetivo. Seguir registrando es lo que más ayuda: ¡sigue así!`,
        ],
        action: null,
      };
    }
  }
}

/** Disclaimer at the end of the report. */
export const PROGRESS_DISCLAIMER =
  "Las estimaciones de progreso son orientativas: salen de lo que registras y de fórmulas aproximadas (1 kg ≈ 7.700 kcal), y el peso real varía por líquidos, digestión y otros factores. No son una predicción exacta ni sustituyen el consejo de un profesional sanitario.";
