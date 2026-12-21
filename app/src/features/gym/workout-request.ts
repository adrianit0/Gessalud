/**
 * «Finalizar» from the notice of a workout left open (It-19, HU-104): the
 * request waits here while the app navigates to /gym-workout, which opens the
 * finish sheet (same pattern as the quick add requests).
 */
let finishRequested = false;

export function requestFinish(): void {
  finishRequested = true;
}

/** Whether the workout page should open the finish sheet (does not clear it). */
export function peekFinishRequest(): boolean {
  return finishRequested;
}

export function clearFinishRequest(): void {
  finishRequested = false;
}
