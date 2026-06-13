function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** A Date as a "YYYY-MM-DDTHH:MM" string in local time for datetime-local inputs. */
function toDateTimeLocal(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/** Now, as a datetime-local input value. */
export function nowDateTimeLocal(): string {
  return toDateTimeLocal(new Date());
}

/** Converts a stored timestamptz ISO string to a datetime-local input value. */
export function isoToDateTimeLocal(iso: string): string {
  return toDateTimeLocal(new Date(iso));
}

/** Formats a timestamptz ISO string as a short Spanish date and time. */
export function formatDateTimeEs(iso: string): string {
  return new Date(iso).toLocaleString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
