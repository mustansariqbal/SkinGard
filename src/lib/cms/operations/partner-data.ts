import { z } from "zod";
import { inciSourceUrl } from "@/lib/skin/inci";

export const ORDER_STATUSES = ["paid", "fulfilled", "refunded", "cancelled"] as const;
export const CURRENCIES = ["GBP", "USD", "EUR", "CAD", "AUD"] as const;
export const INVENTORY_COLUMNS = [
  "sku",
  "inci_product_id",
  "quantity",
  "price_minor",
  "currency",
  "retailer_url",
  "listed",
] as const;
export const ORDER_COLUMNS = [
  "user_id",
  "sku",
  "external_order_id",
  "external_line_id",
  "purchased_at",
  "quantity",
  "amount_minor",
  "currency",
  "status",
] as const;

const boundedText = (max: number) => z.string().trim().min(1).max(max);
const uuid = z.string().trim().uuid();
const integer = (min: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(min).max(2147483647));
const nullableInteger = z.union([z.literal("").transform(() => null), integer(0)]);
const https = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => !value || !!inciSourceUrl(value), "Use an HTTPS URL.");

export const partnerSchema = z.object({
  name: boundedText(140),
  platform: z.string().trim().max(100),
  website_url: https,
  active: z.boolean(),
});

export const inventorySchema = z.object({
  sku: boundedText(100),
  inci_product_id: uuid,
  quantity: nullableInteger,
  price_minor: nullableInteger,
  currency: z.enum(CURRENCIES),
  retailer_url: https,
  listed: z.enum(["true", "false"]).transform((value) => value === "true"),
});

const orderSchema = z.object({
  user_id: uuid,
  sku: boundedText(100),
  external_order_id: boundedText(120),
  external_line_id: boundedText(120),
  purchased_at: z.string().trim().datetime({ offset: true }),
  quantity: integer(1),
  amount_minor: integer(0),
  currency: z.enum(CURRENCIES),
  status: z.enum(ORDER_STATUSES),
});

export type InventoryInput = z.input<typeof inventorySchema>;
export type ImportKind = "inventory" | "orders";
export const IMPORT_LIMIT = 200;

export function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100);
}

// Supports quoted commas and newlines, escaped quotes, CRLF and UTF-8 BOM.
function parseCsv(source: string) {
  const records: string[][] = [];
  let fields: string[] = [];
  let value = "";
  let state: "plain" | "quoted" | "closed" = "plain";
  const endField = () => {
    fields.push(value);
    value = "";
    state = "plain";
  };
  const endRow = () => {
    endField();
    if (fields.some((cell) => cell.trim())) records.push(fields);
    fields = [];
  };
  const csv = source.replace(/^\uFEFF/, "");
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (state === "quoted") {
      if (char !== '"') value += char;
      else if (csv[i + 1] === '"') {
        value += '"';
        i++;
      } else state = "closed";
    } else if (char === "," || char === "\n" || char === "\r") {
      if (char === ",") endField();
      else {
        if (char === "\r" && csv[i + 1] === "\n") i++;
        endRow();
      }
    } else if (char === '"' && state === "plain" && !value) {
      state = "quoted";
    } else if (state === "closed" || char === '"') {
      throw new Error(`Unexpected quote or data in CSV record ${records.length + 1}.`);
    } else {
      value += char;
    }
  }
  if (state === "quoted") throw new Error("The last quoted field is incomplete.");
  endRow();
  return records;
}

export function parsePartnerImport(source: string, kind: ImportKind) {
  if (source.length > 500000) throw new Error("Choose a CSV file under 500 KB.");
  const [rawHeading, ...rows] = parseCsv(source);
  const heading = rawHeading?.map((cell) => cell.trim()) ?? [];
  const expected = kind === "orders" ? ORDER_COLUMNS : INVENTORY_COLUMNS;
  if (
    heading.length !== expected.length ||
    new Set(heading).size !== expected.length ||
    expected.some((name) => !heading.includes(name))
  ) {
    throw new Error(`CSV columns must be: ${expected.join(", ")}.`);
  }
  if (rows.length < 1 || rows.length > IMPORT_LIMIT)
    throw new Error(`Include between 1 and ${IMPORT_LIMIT} data rows.`);
  const seen = new Set<string>();
  return rows.map((row, index) => {
    if (row.length !== heading.length)
      throw new Error(`Record ${index + 2} has the wrong number of columns.`);
    const values = Object.fromEntries(heading.map((name, i) => [name, row[i]]));
    const parsed = (kind === "orders" ? orderSchema : inventorySchema).safeParse(values);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(`Record ${index + 2}, ${issue.path.join(".")}: ${issue.message}`);
    }
    const item = parsed.data;
    const key =
      "external_line_id" in item
        ? JSON.stringify([item.external_order_id, item.external_line_id])
        : item.sku;
    if (seen.has(key))
      throw new Error(`Record ${index + 2} repeats a SKU or order line in this file.`);
    seen.add(key);
    return item;
  });
}
