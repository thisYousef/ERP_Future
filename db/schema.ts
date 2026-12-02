import { sql } from "drizzle-orm";
import { pgTable, text, integer, jsonb, timestamp, pgEnum, check, primaryKey, index } from "drizzle-orm/pg-core";

export const productKind = pgEnum("product_kind", ["standard", "camera_static", "camera_wireless", "dvr"]);
export const serialStatus = pgEnum("serial_status", ["in_stock", "sold", "returned"]);
export const historyEvent = pgEnum("serial_event", ["purchase", "sale", "return", "warranty"]);

export const products = pgTable("inventory_products", {
  id: text().primaryKey(),
  name: text().notNull(),
  barcode: text().notNull().unique(),
  kind: productKind().notNull().default("standard"),
  quantity: integer().notNull().default(0),
  priceCents: integer("price_cents").notNull(),
  costCents: integer("cost_cents").notNull().default(0),
  data: jsonb().$type<Record<string, any>>().notNull().default({}),
}, (table) => [
  check("product_stock_nonnegative", sql`${table.quantity} >= 0`),
  check("product_prices_nonnegative", sql`${table.priceCents} >= 0 AND ${table.costCents} >= 0`),
  check("barcode_printable", sql`${table.barcode} ~ '^[ -~]{1,100}$'`),
]);

export const invoices = pgTable("inventory_invoices", {
  id: text().primaryKey(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  requestId: text("request_id").unique(),
  data: jsonb().$type<Record<string, any>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serials = pgTable("inventory_serials", {
  id: text().primaryKey(),
  productId: text("product_id").notNull().references(() => products.id),
  serialNumber: text("serial_number").notNull().unique(),
  status: serialStatus().notNull().default("in_stock"),
  invoiceId: text("invoice_id").references(() => invoices.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("serial_product_status_idx").on(table.productId, table.status),
  check("serial_canonical", sql`${table.serialNumber} = upper(btrim(${table.serialNumber})) AND length(${table.serialNumber}) BETWEEN 1 AND 120`),
  check("serial_sale_invoice", sql`(${table.status} = 'sold' AND ${table.invoiceId} IS NOT NULL) OR (${table.status} <> 'sold' AND ${table.invoiceId} IS NULL)`),
]);

export const serialHistory = pgTable("serial_history", {
  id: text().primaryKey(),
  serialId: text("serial_id").notNull().references(() => serials.id),
  event: historyEvent().notNull(),
  invoiceId: text("invoice_id").references(() => invoices.id),
  reason: text().notNull(),
  actorId: text("actor_id").notNull(),
  details: jsonb().$type<Record<string, any>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("serial_history_lookup_idx").on(table.serialId, table.createdAt)]);

export const records = pgTable("erp_records", {
  tableName: text("table_name").notNull(),
  id: text().notNull(),
  data: jsonb().$type<Record<string, any>>().notNull(),
}, (table) => [primaryKey({ columns: [table.tableName, table.id] })]);

export const settings = pgTable("erp_settings", {
  key: text().primaryKey(),
  data: jsonb().$type<Record<string, any>>().notNull(),
});
