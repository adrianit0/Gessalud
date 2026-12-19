/**
 * Date the diary should open on, asked for from another page (It-17: the
 * streak's "Completar ayer" in Resumen). It waits here while the app
 * navigates to the diary, which reads it on mount and clears it.
 */
let requested: string | null = null;

export function requestDiaryDate(isoDate: string): void {
  requested = isoDate;
}

/** The date waiting for the diary to mount, if any (does not clear it). */
export function peekDiaryDate(): string | null {
  return requested;
}

export function clearDiaryDate(): void {
  requested = null;
}
