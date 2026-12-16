/**
 * Minimal RFC 4180 CSV reader/writer (It-11): comma separator, double-quoted
 * fields with "" escapes and line breaks inside quotes, CRLF or LF, optional
 * UTF-8 BOM. Enough for the MyFitnessPal exports and Gessalud's own exports.
 */

/** Parses CSV text into rows of raw string cells (empty lines are skipped). */
export function parseCsv(text: string): string[][] {
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  function endCell() {
    row.push(cell);
    cell = "";
  }
  function endRow() {
    endCell();
    if (row.some((value) => value.trim() !== "")) {
      rows.push(row);
    }
    row = [];
  }

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      endCell();
    } else if (char === "\n") {
      endRow();
    } else if (char === "\r") {
      // CRLF: the \n ends the row.
    } else {
      cell += char;
    }
  }
  if (cell !== "" || row.length > 0) {
    endRow();
  }
  return rows;
}

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Serializes rows to CSV (CRLF line ends, quoting only when needed). */
export function toCsv(rows: (string | number)[][]): string {
  return rows.map((row) => row.map((value) => escapeCell(String(value))).join(",")).join("\r\n");
}

/** Header normalization for matching by name: no accents, lower case, single spaces. */
export function normalizeHeader(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Finds the column of each wanted field by any of its accepted names
 * (Spanish or English). Returns -1 for fields that are not present.
 */
export function mapColumns<K extends string>(
  header: string[],
  aliases: Record<K, string[]>,
): Record<K, number> {
  const normalized = header.map(normalizeHeader);
  const result = {} as Record<K, number>;
  for (const key of Object.keys(aliases) as K[]) {
    result[key] = normalized.findIndex((name) =>
      aliases[key].some((alias) => normalizeHeader(alias) === name),
    );
  }
  return result;
}

/** Decimal with a dot (MyFitnessPal); empty or invalid = 0. */
export function csvNumber(value: string | undefined): number {
  const trimmed = (value ?? "").trim();
  if (trimmed === "") {
    return 0;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : 0;
}
