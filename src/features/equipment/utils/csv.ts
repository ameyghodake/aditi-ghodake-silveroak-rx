export type CsvRow = Record<string, string>;

export function parseCsv(source: string): CsvRow[] {
  const input = source.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim().length > 0)) records.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.trim().length > 0)) records.push(row);
  }
  if (records.length < 2) throw new Error("CSV needs a header row and at least one equipment row.");

  const headers = records[0].map((header) => header.trim().toLowerCase());
  if (headers.some((header) => !header)) throw new Error("CSV column names cannot be blank.");
  if (new Set(headers).size !== headers.length) throw new Error("CSV contains duplicate column names.");
  if (!headers.includes("asset_code") || !headers.includes("name")) {
    throw new Error("CSV must include asset_code and name columns.");
  }

  return records.slice(1).map((values, index) => {
    if (values.length !== headers.length) {
      throw new Error("CSV row " + (index + 2) + " has " + values.length + " fields; expected " + headers.length + ".");
    }
    return Object.fromEntries(headers.map((header, column) => [header, values[column].trim().replace(/^'(?=[=+\-@])/, "")]));
  });
}

const FORMULA_START = /^[=+\-@\t\r]/;

export function csvEscape(value: unknown): string {
  let text = String(value ?? "");
  // Spreadsheet apps run text beginning with these characters as a formula.
  if (typeof value === "string" && FORMULA_START.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function serializeCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return [headers.map(csvEscape).join(","), ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(","))].join("\r\n");
}
