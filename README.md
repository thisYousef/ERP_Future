# Enterprise Resource Planning (ERP) System

A modern, scalable ERP solution designed to streamline business operations, manage inventory, and provide real-time data insights. Built with performance and security in mind.

## Core Features

- **Dynamic Dashboard:** Real-time visualization of key performance indicators and business metrics.
- **Inventory Management:** Full CRUD operations for product catalogs with search, filtering, and status tracking.
- **Secure Authentication:** Robust user authentication and session management powered by Supabase.
- **Responsive UI:** A clean, professional, and fully responsive interface optimized for all devices.
- **Real-time Database:** Reliable cloud data persistence and instant updates.

## Tech Stack

- **Frontend:** [React](https://reactjs.org/) with [Vite](https://vitejs.dev/)
- **Language:** [TypeScript](https://www.typescriptlang.org/)
- **Backend:** Netlify Database (Postgres + Drizzle) and Netlify Functions; existing Supabase authentication
- **Styling:** Tailwind CSS
- **Icons:** Lucide React
- **Alerts:** SweetAlert2

## Local Development Setup

Follow these steps to get the project running on your local machine:

1. **Clone the repository:**

   ```bash
   git clone [https://github.com/thisYousef/ERP_Future.git](https://github.com/thisYousef/ERP_Future.git)
   cd ERP_Future

   ```

## Running the code

Run `npm i` to install the dependencies.

Run `npm run dev` to start the development server.

## Barcode inventory and serial tracking

The product, sales, purchases, invoices, dashboard, customer/supplier ledgers, and backup screens share Netlify Database. Existing Supabase authentication is retained; the original Supabase data is read only during the explicit, one-time import and is never deleted or written by the new application.

On the first login after deployment, use **Import existing data and continue** in the setup screen. Stop all edits and sales in older deployments during the import. Products, invoices, customers, suppliers, balances, purchases, payments, and expenses are copied together in one transaction. A failed import rolls back completely; a successful import cannot be repeated accidentally. The source account must have read access to all of those tables. Large source tables are paginated, and the destination writes are batched. Resolve any duplicate existing barcodes/invoice numbers or invalid stock/prices in the source before retrying a failed import.

Review imported product types. Camera/DVR names are initially classified automatically, but classification should be checked manually. Existing stock quantities and old invoices are preserved; serial numbers are **not invented** for historical stock or historical sales. Use **Serials** on a product to register a serial for each existing piece without increasing its quantity. A serialized piece cannot be sold until its real serial is registered and available. Historical invoices without serials remain readable, but cannot reconstruct per-device history from before migration.

- **Products:** Enter a manufacturer barcode, or leave it blank to generate an internal Code128 barcode. Use the barcode action to preview and print a JsBarcode label. Select ordinary product, static camera, wireless camera, or DVR/NVR. New serialized opening stock requires one serial per piece.
- **Purchases:** Enter or scan every device serial; the receipt, inventory, serial purchase history, and any supplier debt are saved in one transaction. Repeated serials cause the entire receipt to roll back.
- **Sales:** USB/Bluetooth/wireless keyboard-wedge scanners should append `Enter`. A mobile phone can scan using its camera over HTTPS with camera permission. A product barcode opens serial selection for devices; scanning an available serial adds that specific piece. The scan field regains focus after every successful or failed scan.
- **Invoice safety:** Current prices, discounts, available stock, selected serials, customer debt, and history are validated/saved server-side in a database transaction. Product rows are locked in a consistent order and serial updates require `in_stock`. PostgreSQL `UNIQUE` constraints prevent duplicate serials globally and also enforce unique barcodes and invoice numbers. Serial values are stored uppercase and trimmed, with a database check enforcing that canonical form. Invoice request IDs make retries idempotent.
- **Returns:** Return a single device from **Serials and warranty**, or all remaining invoice items from the invoice's return action. A reason is required. `in_stock` makes the piece saleable again; `returned` quarantines it without increasing available stock. Returns update the invoice net total/profit and customer debt atomically, proportionally allocate the original discount, and retain the original invoice and return details. Complete returns move the invoice out of active reports into the archive. Ordinary products without serials can be returned through the full-invoice action.
- **Warranty:** Scan a serial to see purchases, sales, returns, reasons, dates, and warranty follow-ups. Record a warranty note and optional expiry date. After inspecting a quarantined device, use the release action to return it to saleable stock; this is recorded in its history.
- **Backups:** The sidebar Excel export includes all invoices (including archived returns), serials, serial history, and the other ERP records; nested invoice/history details are exported as JSON cells.

After an uncertain network failure, use the same save/return retry button until the server confirms the outcome rather than creating another invoice. Draft editing is disabled during such retries. Concurrent saves from different devices cannot sell the same serial or drive available stock below zero.

### Netlify setup and validation

Netlify provisions the database and applies the generated migrations in `netlify/database/migrations/` on deployment. `db/schema.ts` is the schema source, and `drizzle.config.ts` directs future migrations to that directory. Both Drizzle packages are pinned to the beta release that includes the Netlify adapter. Use `npx drizzle-kit generate --name <descriptive_name>` after schema changes; do not apply handwritten DDL to the deployed database.

Keep the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` available to the frontend and Functions runtime, or additionally set the server-only names `SUPABASE_URL` and `SUPABASE_ANON_KEY`. These authenticate existing sessions and authorize the one-time source import; no service-role key is required. Never expose a database connection string in frontend environment variables.

For local development including the API, run `/opt/buildhome/node-deps/node_modules/.bin/netlify dev --port 8889` rather than Vite alone. Use `npm run typecheck:inventory` to check the integrated app entry point, barcode interfaces, Functions, schema, and migration configuration. The repository-wide TypeScript check also includes unused legacy UI templates with unresolved version-suffixed imports and the old unused backup helper; those unrelated issues are outside this feature.
