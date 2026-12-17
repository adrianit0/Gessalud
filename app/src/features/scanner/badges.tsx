import { novaLabels, type NovaGroup, type NutriScore } from "@/features/scanner/product";

/** Official Nutri-Score colours (A dark green … E red-orange). */
const nutriScoreColors: Record<NutriScore, string> = {
  a: "bg-[#038141] text-white",
  b: "bg-[#85bb2f] text-[#0b1a00]",
  c: "bg-[#fecb02] text-[#2a2100]",
  d: "bg-[#ee8100] text-[#2a1600]",
  e: "bg-[#e63e11] text-white",
};

const novaColors: Record<NovaGroup, string> = {
  1: "bg-[#00aa00] text-white",
  2: "bg-[#ffcc00] text-[#2a2100]",
  3: "bg-[#ff6600] text-[#2a1000]",
  4: "bg-[#ff0000] text-white",
};

/** Nutri-Score letter; "?" when Open Food Facts has none. */
export function NutriScoreBadge({
  grade,
  size = "md",
}: {
  grade: NutriScore | null;
  size?: "sm" | "md";
}) {
  const box = size === "sm" ? "size-7 text-sm" : "size-10 text-lg";
  const label = grade ? `Nutri-Score ${grade.toUpperCase()}` : "Sin Nutri-Score";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-bold ${box} ${
        grade ? nutriScoreColors[grade] : "border border-border text-muted"
      }`}
    >
      {grade ? grade.toUpperCase() : "?"}
    </span>
  );
}

/** NOVA processing group 1–4 with its meaning. */
export function NovaBadge({ group }: { group: NovaGroup | null }) {
  if (group === null) {
    return <span className="text-xs text-muted">Sin grado NOVA</span>;
  }
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className={`inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-lg font-bold ${novaColors[group]}`}
      >
        {group}
      </span>
      <span className="text-sm">
        <span className="sr-only">NOVA {group}: </span>
        {novaLabels[group]}
      </span>
    </span>
  );
}
