export type ParsedRow = {
  year: number;
  make: string;
  model: string;
  price: number;
  mileage: number;
  fuel: string;
  gearbox: string;
  body: string;
  color: string;
  description: string;
};

export type ParseResult = {
  rows: ParsedRow[];
  problems: { line: number; reason: string }[];
};

const FIELDS = [
  "year",
  "make",
  "model",
  "price",
  "mileage",
  "fuel",
  "gearbox",
  "body",
  "color",
  "description",
] as const;

type Field = (typeof FIELDS)[number];

const ALIASES: Record<Field, string[]> = {
  year: ["year", "yr", "model year", "سنة", "السنة"],
  make: ["make", "brand", "manufacturer", "ماركة", "الماركة"],
  model: ["model", "موديل", "الموديل"],
  price: ["price", "asking price", "cost", "سعر", "السعر"],
  mileage: ["mileage", "miles", "km", "kilometers", "odometer", "عداد", "الكيلومترات"],
  fuel: ["fuel", "fuel type", "وقود", "الوقود"],
  gearbox: ["gearbox", "transmission", "gears", "ناقل", "الفتيس"],
  body: ["body", "body type", "type", "شكل", "النوع"],
  color: ["color", "colour", "لون", "اللون"],
  description: ["description", "notes", "note", "details", "وصف", "الوصف"],
};

const num = (value: string): number => {
  const cleaned = (value || "").replace(/[^0-9.]/g, "");
  if (!cleaned) return 0;
  const n = Math.round(parseFloat(cleaned));
  return Number.isFinite(n) ? n : 0;
};

const text = (value: string): string => (value || "").replace(/^["']|["']$/g, "").trim();

const splitLine = (line: string, delimiter: string): string[] =>
  line.split(delimiter).map(text);

const detectDelimiter = (line: string): string | null => {
  if (line.includes("\t")) return "\t";
  if (line.includes(",")) return ",";
  if (line.includes(";")) return ";";
  return null;
};

const headerIndex = (cells: string[]): Record<Field, number> | null => {
  const lower = cells.map((c) => c.toLowerCase().trim());
  let hits = 0;
  const map = {} as Record<Field, number>;
  for (const field of FIELDS) {
    const idx = lower.findIndex((c) => ALIASES[field].includes(c));
    map[field] = idx;
    if (idx >= 0) hits += 1;
  }
  return hits >= 3 ? map : null;
};

export function parseInventory(text: string): ParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows: ParsedRow[] = [];
  const problems: { line: number; reason: string }[] = [];
  if (!lines.length) return { rows, problems };

  const delimiter = detectDelimiter(lines[0]);
  if (!delimiter) {
    return { rows, problems: [{ line: 1, reason: "No columns found. Separate values with a tab or a comma." }] };
  }

  const first = splitLine(lines[0], delimiter);
  const header = headerIndex(first);
  const start = header ? 1 : 0;

  for (let i = start; i < lines.length; i += 1) {
    const cells = splitLine(lines[i], delimiter);
    const get = (field: Field): string => {
      if (header) {
        const idx = header[field];
        return idx >= 0 ? cells[idx] || "" : "";
      }
      const idx = FIELDS.indexOf(field);
      return cells[idx] || "";
    };

    const row: ParsedRow = {
      year: num(get("year")),
      make: get("make"),
      model: get("model"),
      price: num(get("price")),
      mileage: num(get("mileage")),
      fuel: get("fuel"),
      gearbox: get("gearbox"),
      body: get("body"),
      color: get("color"),
      description: get("description"),
    };

    const missing: string[] = [];
    if (!row.make) missing.push("make");
    if (!row.model) missing.push("model");
    if (!row.year) missing.push("year");
    if (!row.price) missing.push("price");
    if (missing.length) {
      problems.push({ line: i + 1, reason: `missing ${missing.join(", ")}` });
      continue;
    }
    rows.push(row);
  }

  return { rows, problems };
}
