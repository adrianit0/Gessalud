const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Minutes since midnight for a "HH:MM" time, or null if malformed. */
function minutesOfDay(time: string): number | null {
  if (!timeRegex.test(time)) {
    return null;
  }
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Estimated time in bed in minutes, from bedtime to wake time (owner's choice,
 * It-4: bedtime → wake_time). Crosses midnight: a wake time at or before
 * bedtime counts as the following day. Returns null if either time is missing
 * or malformed (the model does not store this value; it is derived in client).
 */
export function estimatedSleepMinutes(
  bedtime: string | null,
  wakeTime: string | null,
): number | null {
  if (!bedtime || !wakeTime) {
    return null;
  }
  const bed = minutesOfDay(bedtime);
  const wake = minutesOfDay(wakeTime);
  if (bed === null || wake === null) {
    return null;
  }
  const diff = wake - bed;
  // diff <= 0 means the wake time is on the next calendar day.
  return diff > 0 ? diff : diff + 1440;
}

/** Human duration in Spanish, e.g. "7 h 30 min", "8 h", "45 min". */
export function formatSleepDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) {
    return `${mins} min`;
  }
  if (mins === 0) {
    return `${hours} h`;
  }
  return `${hours} h ${mins} min`;
}
