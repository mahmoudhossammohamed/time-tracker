const FORMULA_START = /^[=+\-@\t\r]/;

/** One quoted CSV cell, guarded against spreadsheet formula injection. */
export function csvCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function csvLine(values: (string | number | boolean | null | undefined)[]): string {
  return values.map(csvCell).join(',');
}
