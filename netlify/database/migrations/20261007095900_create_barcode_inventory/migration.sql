CREATE TYPE "serial_event" AS ENUM('purchase', 'sale', 'return', 'warranty');--> statement-breakpoint
CREATE TYPE "product_kind" AS ENUM('standard', 'camera_static', 'camera_wireless', 'dvr');--> statement-breakpoint
CREATE TYPE "serial_status" AS ENUM('in_stock', 'sold', 'returned');--> statement-breakpoint
CREATE TABLE "inventory_invoices" (
	"id" text PRIMARY KEY,
	"invoice_number" text NOT NULL UNIQUE,
	"request_id" text UNIQUE,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_products" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"barcode" text NOT NULL UNIQUE,
	"kind" "product_kind" DEFAULT 'standard'::"product_kind" NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"price_cents" integer NOT NULL,
	"cost_cents" integer DEFAULT 0 NOT NULL,
	"data" jsonb DEFAULT '{}' NOT NULL,
	CONSTRAINT "product_stock_nonnegative" CHECK ("quantity" >= 0),
	CONSTRAINT "product_prices_nonnegative" CHECK ("price_cents" >= 0 AND "cost_cents" >= 0),
	CONSTRAINT "barcode_printable" CHECK ("barcode" ~ '^[ -~]{1,100}$')
);
--> statement-breakpoint
CREATE TABLE "erp_records" (
	"table_name" text,
	"id" text,
	"data" jsonb NOT NULL,
	CONSTRAINT "erp_records_pkey" PRIMARY KEY("table_name","id")
);
--> statement-breakpoint
CREATE TABLE "serial_history" (
	"id" text PRIMARY KEY,
	"serial_id" text NOT NULL,
	"event" "serial_event" NOT NULL,
	"invoice_id" text,
	"reason" text NOT NULL,
	"actor_id" text NOT NULL,
	"details" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_serials" (
	"id" text PRIMARY KEY,
	"product_id" text NOT NULL,
	"serial_number" text NOT NULL UNIQUE,
	"status" "serial_status" DEFAULT 'in_stock'::"serial_status" NOT NULL,
	"invoice_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "serial_canonical" CHECK ("serial_number" = upper(btrim("serial_number")) AND length("serial_number") BETWEEN 1 AND 120),
	CONSTRAINT "serial_sale_invoice" CHECK (("status" = 'sold' AND "invoice_id" IS NOT NULL) OR ("status" <> 'sold' AND "invoice_id" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "erp_settings" (
	"key" text PRIMARY KEY,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX "serial_history_lookup_idx" ON "serial_history" ("serial_id","created_at");--> statement-breakpoint
CREATE INDEX "serial_product_status_idx" ON "inventory_serials" ("product_id","status");--> statement-breakpoint
ALTER TABLE "serial_history" ADD CONSTRAINT "serial_history_serial_id_inventory_serials_id_fkey" FOREIGN KEY ("serial_id") REFERENCES "inventory_serials"("id");--> statement-breakpoint
ALTER TABLE "serial_history" ADD CONSTRAINT "serial_history_invoice_id_inventory_invoices_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "inventory_invoices"("id");--> statement-breakpoint
ALTER TABLE "inventory_serials" ADD CONSTRAINT "inventory_serials_product_id_inventory_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "inventory_products"("id");--> statement-breakpoint
ALTER TABLE "inventory_serials" ADD CONSTRAINT "inventory_serials_invoice_id_inventory_invoices_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "inventory_invoices"("id");