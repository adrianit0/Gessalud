import { CalendarClock, Info, PartyPopper, ShieldAlert, TrendingDown } from "lucide-react";
import Link from "next/link";
import type { Progress } from "@/features/diary/progress";
import { progressMessage, type ProgressTone } from "@/features/diary/progress-messages";

interface ProgressCardProps {
  /** undefined while the weight logs are loading. */
  progress: Progress | undefined;
}

const toneStyles: Record<ProgressTone, { border: string; icon: string }> = {
  success: { border: "border-success", icon: "text-success" },
  info: { border: "border-accent", icon: "text-accent" },
  warning: { border: "border-warning", icon: "text-warning" },
  danger: { border: "border-danger", icon: "text-danger" },
};

function ToneIcon({ progress, className }: { progress: Progress; className: string }) {
  switch (progress.kind) {
    case "unhealthy":
      return <ShieldAlert aria-hidden className={className} />;
    case "reached":
    case "ahead":
    case "onTrack":
      return <PartyPopper aria-hidden className={className} />;
    case "needDays":
      return <CalendarClock aria-hidden className={className} />;
    case "behind":
    case "stalled":
      return <TrendingDown aria-hidden className={className} />;
    default:
      return <Info aria-hidden className={className} />;
  }
}

/**
 * "Tu progreso" (It-18), on top of the reports: positive reinforcement and an
 * estimate of the time left to the target weight, or a direct warning (with
 * no estimate) when the intake is not healthy.
 */
export function ProgressCard({ progress }: ProgressCardProps) {
  if (progress === undefined) {
    return (
      <section
        aria-labelledby="progress-title"
        className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4"
      >
        <h2 id="progress-title" className="text-sm font-medium text-muted">
          Tu progreso
        </h2>
        <p role="status" className="text-sm text-muted">
          Calculando tu progreso…
        </p>
      </section>
    );
  }

  const message = progressMessage(progress);
  const style = toneStyles[message.tone];
  return (
    <section
      aria-labelledby="progress-title"
      className={`flex flex-col gap-3 rounded-xl border-2 ${style.border} bg-surface p-4`}
    >
      <div className="flex items-start gap-3">
        <ToneIcon progress={progress} className={`mt-0.5 size-6 shrink-0 ${style.icon}`} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Tu progreso</p>
          <h2 id="progress-title" className="text-base font-semibold">
            {message.title}
          </h2>
        </div>
      </div>
      <div
        role={message.tone === "danger" ? "alert" : undefined}
        className="flex flex-col gap-2 text-sm"
      >
        {message.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      {message.note ? <p className="text-xs text-muted">{message.note}</p> : null}
      {message.action ? (
        <Link
          href={message.action.href}
          className="flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white active:bg-primary-strong"
        >
          {message.action.label}
        </Link>
      ) : null}
    </section>
  );
}
