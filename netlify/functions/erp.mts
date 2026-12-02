import type { Config } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";
import { and, asc, desc, eq, gt, gte, lt, lte, ne, sql, type SQL } from "drizzle-orm";
import { database } from "../../db/index.js";
import { invoices, products, records, serials, serialHistory, settings } from "../../db/schema.js";
import { ApiError, barcode, cents, kind, list, quantity, serialNumber, text } from "./lib/validation.js";

type Transaction = Parameters<Parameters<ReturnType<typeof database>["transaction"]>[0]>[0];
type ProductRow = typeof products.$inferSelect;
const recordTables = ["customers_", "suppliers_", "expenses_", "purchases_", "supplier_payments", "customer_payments"];

function productView(product: ProductRow) {
  return { ...product.data, id: product.id, name: product.name, barcode: product.barcode, kind: product.kind,
    quantity: product.quantity, price: product.priceCents / 100, cost: product.costCents / 100 };
}

function authenticatedClient(token: string) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new ApiError(503, "إعدادات تسجيل الدخول الحالية غير متاحة للخادم");
  return createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
}

async function appendHistory(tx: Transaction, serialId: string, event: "purchase" | "sale" | "return" | "warranty", actorId: string, reason: string, invoiceId: string | null = null, details = {}) {
  await tx.insert(serialHistory).values({ id: crypto.randomUUID(), serialId, event, actorId, reason, invoiceId, details });
}

async function changeBalance(tx: Transaction, tableName: string, id: string, deltaCents: number) {
  const [record] = await tx.select().from(records).where(and(eq(records.tableName, tableName), eq(records.id, id))).for("update");
  if (!record) throw new ApiError(400, "العميل أو المورد غير موجود");
  const balance = Math.round(Number(record.data.balance || 0) * 100) + deltaCents;
  await tx.update(records).set({ data: { ...record.data, balance: balance / 100 } }).where(and(eq(records.tableName, tableName), eq(records.id, id)));
}

async function receiveSerials(tx: Transaction, product: ProductRow, values: unknown, actorId: string, reason: string, increaseStock: boolean) {
  const numbers = list(values).map(serialNumber);
  if (product.kind === "standard") throw new ApiError(400, "اختر نوع كاميرا أو DVR أولاً");
  if (!increaseStock) {
    const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(serials).where(and(eq(serials.productId, product.id), eq(serials.status, "in_stock")));
    if (numbers.length > product.quantity - count) throw new ApiError(400, "عدد السيريالات أكبر من المخزون غير المسجل");
  }
  for (const number of numbers) {
    const id = crypto.randomUUID();
    await tx.insert(serials).values({ id, productId: product.id, serialNumber: number });
    await appendHistory(tx, id, "purchase", actorId, reason);
  }
  if (increaseStock) await tx.update(products).set({ quantity: sql`${products.quantity} + ${numbers.length}` }).where(eq(products.id, product.id));
  return numbers;
}

function queryWhere(body: any, tableName: string): SQL[] {
  const conditions: SQL[] = [];
  if (recordTables.includes(tableName)) conditions.push(eq(records.tableName, tableName));
  for (const filter of body.filters || []) {
    const column = text(filter.column, "الحقل", 60);
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(column)) throw new ApiError(400, "حقل غير صالح");
    const data = tableName === "products_" ? products.data : tableName === "sales_" ? invoices.data : records.data;
    let expression: SQL = sql`${data}->>${column}`;
    if (column === "id") expression = sql`${tableName === "products_" ? products.id : tableName === "sales_" ? invoices.id : records.id}`;
    if (tableName === "products_") {
      if (column === "quantity") expression = sql`${products.quantity}`;
      if (column === "name") expression = sql`${products.name}`;
      if (column === "barcode") expression = sql`${products.barcode}`;
    }
    if (filter.value === null || filter.value === undefined || typeof filter.value === "object") throw new ApiError(400, "قيمة بحث غير صالحة");
    const op = String(filter.op);
    const isIntegerColumn = tableName === "products_" && column === "quantity";
    if (op === "eq" || op === "neq") {
      // Compare as text so legacy numeric ids and new UUID ids can be mixed without cast errors.
      const left = sql`(${expression})::text`;
      const right = String(filter.value);
      conditions.push(op === "eq" ? sql`${left} = ${right}` : sql`${left} IS DISTINCT FROM ${right}`);
      continue;
    }
    const operations = { gt, gte, lt, lte };
    const operation = operations[op as keyof typeof operations];
    if (!operation) throw new ApiError(400, "شرط بحث غير صالح");
    if (typeof filter.value === "number") {
      if (!Number.isFinite(filter.value)) throw new ApiError(400, "قيمة بحث غير صالحة");
      // Only cast values that look numeric; anything else is treated as NULL instead of failing the whole query.
      if (!isIntegerColumn) expression = sql`(CASE WHEN (${expression}) ~ '^ *-?[0-9]+([.][0-9]+)? *$' THEN (${expression})::numeric END)`;
      conditions.push(operation(expression, filter.value));
    } else conditions.push(operation(sql`(${expression})::text`, String(filter.value)));
  }
  return conditions;
}

async function query(body: any, actorId: string) {
  const db = database();
  const tableName = text(body.table, "الجدول");
  if (!["products_", "sales_", ...recordTables].includes(tableName)) throw new ApiError(400, "جدول غير صالح");
  const conditions = queryWhere(body, tableName);
  if (body.operation && body.operation !== "select") {
    return db.transaction(async (tx) => {
      if (tableName === "sales_" || tableName === "purchases_") throw new ApiError(400, "استخدم حفظ الفاتورة الآمن أو المرتجعات");
      if (tableName === "products_") {
        if (body.operation === "insert") {
          const result = [];
          for (const value of list(Array.isArray(body.values) ? body.values : [body.values])) {
            const productKind = kind(value.kind || "standard");
            const stock = quantity(value.quantity || 0, true);
            const [product] = await tx.insert(products).values({ id: crypto.randomUUID(), name: text(value.name, "اسم المنتج"), barcode: barcode(value.barcode),
              kind: productKind, quantity: stock, priceCents: cents(value.price), costCents: cents(value.cost || 0),
              data: { ...value, created_at: new Date().toISOString(), serialNumbers: undefined } }).returning();
            if (productKind !== "standard" && stock > 0) {
              if (!Array.isArray(value.serialNumbers) || value.serialNumbers.length !== stock) throw new ApiError(400, "أدخل سيريالاً لكل قطعة");
              await receiveSerials(tx, product, value.serialNumbers, actorId, "إضافة مخزون أولي", false);
            }
            result.push(productView(product));
          }
          return result;
        }
        if (!body.filters?.some((filter: any) => filter.column === "id" && filter.op === "eq")) throw new ApiError(400, "حدد المنتج");
        const [product] = await tx.select().from(products).where(and(...conditions)).for("update");
        if (!product) throw new ApiError(404, "المنتج غير موجود");
        if (body.operation === "delete") {
          const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(invoices).where(sql`EXISTS (SELECT 1 FROM jsonb_array_elements(${invoices.data}->'items') AS item WHERE item->>'productId' = ${product.id})`);
          if (count || product.quantity > 0) throw new ApiError(409, "لا يمكن حذف منتج له مخزون أو فواتير؛ احتفظ به للتاريخ والضمان");
          await tx.delete(products).where(eq(products.id, product.id));
          return [];
        }
        const value = body.values;
        const productKind = value.kind === undefined ? product.kind : kind(value.kind);
        if (productKind === "standard" && product.kind !== "standard") throw new ApiError(400, "لا يمكن إلغاء تتبع السيريالات");
        const stock = value.quantity === undefined ? product.quantity : quantity(value.quantity, true);
        if (product.kind !== "standard" && stock !== product.quantity) throw new ApiError(400, "عدّل مخزون الأجهزة من المشتريات أو المرتجعات");
        const [updated] = await tx.update(products).set({ name: value.name === undefined ? product.name : text(value.name, "اسم المنتج"),
          barcode: value.barcode === undefined ? product.barcode : barcode(value.barcode), kind: productKind, quantity: stock,
          priceCents: value.price === undefined ? product.priceCents : cents(value.price), costCents: value.cost === undefined ? product.costCents : cents(value.cost),
          data: { ...product.data, ...value } }).where(eq(products.id, product.id)).returning();
        return [productView(updated)];
      }
      if (body.operation === "insert") {
        const result = [];
        for (const value of list(Array.isArray(body.values) ? body.values : [body.values])) {
          const id = crypto.randomUUID();
          const data = { ...value, id, created_at: value.created_at || new Date().toISOString() };
          await tx.insert(records).values({ tableName, id, data });
          result.push(data);
        }
        return result;
      }
      if (!body.filters?.length) throw new ApiError(400, "حدد السجل المطلوب");
      const selected = await tx.select().from(records).where(and(...conditions)).for("update");
      const result = [];
      for (const record of selected) {
        const target = and(eq(records.tableName, tableName), eq(records.id, record.id));
        if (body.operation === "delete") await tx.delete(records).where(target);
        else if (body.operation === "update") {
          const data = { ...record.data, ...body.values, id: record.id };
          await tx.update(records).set({ data }).where(target);
          result.push(data);
        } else throw new ApiError(400, "عملية غير صالحة");
      }
      return result;
    });
  }
  const limit = Math.min(quantity(body.limit ?? 1000), 1000);
  const offset = quantity(body.offset || 0, true);
  const dataColumn = tableName === "products_" ? products.data : tableName === "sales_" ? invoices.data : records.data;
  const orderColumn = body.order?.column || "id";
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(orderColumn)) throw new ApiError(400, "ترتيب غير صالح");
  let orderExpression = sql`${dataColumn}->>${orderColumn}`;
  if (tableName === "products_" && orderColumn === "name") orderExpression = sql`${products.name}`;
  if (tableName === "sales_" && orderColumn === "created_at") orderExpression = sql`${invoices.createdAt}`;
  const order = body.order?.ascending === false ? desc(orderExpression) : asc(orderExpression);
  let result: Record<string, any>[];
  if (tableName === "products_") result = (await db.select().from(products).where(and(...conditions)).orderBy(order, asc(products.id)).limit(limit).offset(offset)).map(productView);
  else if (tableName === "sales_") result = (await db.select().from(invoices).where(and(...conditions, sql`coalesce(${invoices.data}->>'status', 'active') <> 'voided'`)).orderBy(order, asc(invoices.id)).limit(limit).offset(offset)).map((row) => ({ ...row.data, id: row.id, invoice_number: row.invoiceNumber, created_at: row.createdAt.toISOString() }));
  else result = (await db.select().from(records).where(and(...conditions)).orderBy(order, asc(records.id)).limit(limit).offset(offset)).map((row) => row.data);
  if (body.select?.includes("suppliers_")) {
    const suppliers = await db.select().from(records).where(eq(records.tableName, "suppliers_"));
    result = result.map((row) => ({ ...row, suppliers_: suppliers.find((supplier) => supplier.id === String(row.supplier_id))?.data || null }));
  }
  if (body.select?.includes("customer_payments")) {
    const payments = await db.select().from(records).where(eq(records.tableName, "customer_payments"));
    result = result.map((row) => ({ ...row, customer_payments: [{ count: payments.filter((payment) => String(payment.data.customer_id) === String(row.id)).length }] }));
  }
  return result;
}

function legacyCents(value: unknown) {
  const result = Math.round(Number(value || 0) * 100);
  return Number.isFinite(result) ? Math.min(Math.max(result, 0), 2000000000) : 0;
}

function legacyInteger(value: unknown) {
  const result = Math.floor(Number(value || 0));
  return Number.isFinite(result) ? Math.min(Math.max(result, 0), 1000000) : 0;
}

function safeJson(value: string) {
  try { return JSON.parse(value); } catch { return []; }
}

async function importLegacy(client: ReturnType<typeof authenticatedClient>, actorId: string) {
  const db = database();
  const all: Record<string, any[]> = {};
  for (const table of ["products_", "sales_", ...recordTables]) {
    all[table] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await client.from(table).select("*").order("id").range(offset, offset + 999);
      // A legacy table that was never created is treated as empty instead of blocking the import.
      if (error && ["42P01", "PGRST205", "PGRST106"].includes(String(error.code))) break;
      if (error) throw new ApiError(409, `تعذر استيراد ${table}؛ لم يتم تغيير البيانات`);
      all[table].push(...data);
      if (data.length < 1000) break;
    }
  }
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(827104)`);
    const [existing] = await tx.select().from(settings).where(eq(settings.key, "migration"));
    if (existing) return existing.data;
    // Legacy data can be messy (duplicate/blank barcodes, prices with >2 decimals, negative stock,
    // duplicate invoice numbers). Normalise instead of failing the whole import.
    const usedBarcodes = new Set<string>();
    const importedProducts = all.products_.map((value) => {
      const name = String(value.name ?? "").trim().slice(0, 200) || `منتج ${value.id}`;
      const label = `${name} ${value.itemCategory || ""}`;
      const productKind = /dvr|nvr|مسجل/i.test(label) ? "dvr" : /camera|كامير/i.test(label) ? (/wireless|wifi|wi-fi|لاسلك|واي/i.test(label) ? "camera_wireless" : "camera_static") : "standard";
      let code = String(value.barcode ?? "").trim();
      if (!/^[\x20-\x7E]{1,100}$/.test(code) || usedBarcodes.has(code)) code = barcode(undefined);
      usedBarcodes.add(code);
      const validKind = ["standard", "camera_static", "camera_wireless", "dvr"].includes(value.kind) ? value.kind : productKind;
      return { id: String(value.id), name, barcode: code, kind: kind(validKind), quantity: legacyInteger(value.quantity),
        priceCents: legacyCents(value.price), costCents: legacyCents(value.cost), data: value };
    });
    for (let offset = 0; offset < importedProducts.length; offset += 250) await tx.insert(products).values(importedProducts.slice(offset, offset + 250));
    const usedInvoiceNumbers = new Set<string>();
    const importedInvoices = all.sales_.map((value) => {
      let invoiceNumber = String(value.invoice_number ?? "").trim() || `LEGACY-${value.id}`;
      if (usedInvoiceNumbers.has(invoiceNumber)) invoiceNumber = `${invoiceNumber}-${value.id}`;
      usedInvoiceNumbers.add(invoiceNumber);
      const rawItems = typeof value.items === "string" ? safeJson(value.items) : value.items;
      const items = Array.isArray(rawItems) ? rawItems.map((item: any) => ({ ...item, productId: String(item?.productId ?? "") })) : [];
      const created = value.created_at ? new Date(value.created_at) : new Date();
      return { id: String(value.id), invoiceNumber, data: { ...value, items }, createdAt: Number.isFinite(created.getTime()) ? created : new Date() };
    });
    for (let offset = 0; offset < importedInvoices.length; offset += 250) await tx.insert(invoices).values(importedInvoices.slice(offset, offset + 250));
    for (const table of recordTables) {
      const seenIds = new Set<string>();
      const values = all[table].filter((value) => {
        const id = String(value.id ?? "");
        if (!id || seenIds.has(id)) return false;
        seenIds.add(id);
        return true;
      }).map((value) => ({ tableName: table, id: String(value.id), data: { ...value, id: String(value.id) } }));
      for (let offset = 0; offset < values.length; offset += 250) await tx.insert(records).values(values.slice(offset, offset + 250));
    }
    const data = { completedAt: new Date().toISOString(), actorId, counts: Object.fromEntries(Object.entries(all).map(([table, rows]) => [table, rows.length])) };
    await tx.insert(settings).values({ key: "migration", data });
    return data;
  });
}

async function saveSale(body: any, actorId: string) {
  const requestId = text(body.requestId, "معرّف الطلب", 100);
  const input = list(body.items);
  const discount = cents(body.discount || 0);
  return database().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${requestId}))`);
    const [existing] = await tx.select().from(invoices).where(eq(invoices.requestId, requestId));
    if (existing) return { ...existing.data, id: existing.id, invoice_number: existing.invoiceNumber };
    const invoiceId = crypto.randomUUID();
    const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${invoiceId.toUpperCase()}`;
    const items: any[] = [];
    let subtotal = 0;
    let profit = 0;
    const seen = new Set<string>();
    for (const item of [...input].sort((first, second) => String(first.productId).localeCompare(String(second.productId)))) {
      const productId = text(item.productId, "المنتج");
      if (seen.has(productId)) throw new ApiError(400, "اجمع كميات المنتج في سطر واحد");
      seen.add(productId);
      const [product] = await tx.select().from(products).where(eq(products.id, productId)).for("update");
      if (!product) throw new ApiError(404, "المنتج غير موجود");
      const stock = quantity(item.quantity);
      if (product.quantity < stock) throw new ApiError(409, `المخزون غير كافٍ: ${product.name}. ربما تم بيعه من جهاز آخر`);
      const numbers = product.kind === "standard" ? [] : list(item.serialNumbers).map(serialNumber);
      if (product.kind !== "standard" && numbers.length !== stock) throw new ApiError(400, `حدد سيريالاً لكل قطعة: ${product.name}`);
      subtotal += product.priceCents * stock;
      profit += (product.priceCents - product.costCents) * stock;
      if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(profit)) throw new ApiError(400, "قيمة الفاتورة أكبر من الحد المسموح");
      items.push({ productId, productName: product.name, quantity: stock, price: product.priceCents / 100,
        cost: product.costCents / 100, serialNumbers: numbers, returnedQuantity: 0, returnedSerials: [] });
    }
    if (discount > subtotal) throw new ApiError(400, "الخصم أكبر من قيمة الفاتورة");
    const data = { invoice_number: invoiceNumber, customer_name: text(body.customerName || "عميل نقدي", "العميل"), customer_id: body.customerId || null,
      items, discount: discount / 100, total: (subtotal - discount) / 100, profit: (profit - discount) / 100, created_at: new Date().toISOString(), status: "active" };
    await tx.insert(invoices).values({ id: invoiceId, invoiceNumber, requestId, data });
    for (const item of items) {
      await tx.update(products).set({ quantity: sql`${products.quantity} - ${item.quantity}` }).where(eq(products.id, item.productId));
      for (const number of item.serialNumbers) {
        const [updated] = await tx.update(serials).set({ status: "sold", invoiceId }).where(and(eq(serials.productId, item.productId), eq(serials.serialNumber, number), eq(serials.status, "in_stock"))).returning();
        if (!updated) throw new ApiError(409, `السيريال غير متاح للبيع: ${number}`);
        await appendHistory(tx, updated.id, "sale", actorId, `بيع ${invoiceNumber}`, invoiceId);
      }
    }
    if (data.customer_id) {
      await changeBalance(tx, "customers_", String(data.customer_id), subtotal - discount);
      const id = crypto.randomUUID();
      await tx.insert(records).values({ tableName: "customer_payments", id, data: { id, customer_id: data.customer_id, invoice_id: invoiceId,
        amount: data.total, type: "دين", description: `فاتورة مبيعات رقم ${invoiceNumber}`, created_at: data.created_at } });
    }
    return { ...data, id: invoiceId };
  });
}

async function savePurchase(body: any, actorId: string) {
  const id = text(body.requestId, "معرّف الطلب", 100);
  const supplierId = text(body.supplierId, "المورد");
  if (!["cash", "credit"].includes(body.paymentType)) throw new ApiError(400, "نوع الدفع غير صالح");
  return database().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${id}))`);
    const [existing] = await tx.select().from(records).where(and(eq(records.tableName, "purchases_"), eq(records.id, id)));
    if (existing) return existing.data;
    const [supplier] = await tx.select().from(records).where(and(eq(records.tableName, "suppliers_"), eq(records.id, supplierId)));
    if (!supplier) throw new ApiError(400, "المورد غير موجود");
    let total = 0;
    const items: any[] = [];
    for (const item of [...list(body.items)].sort((first, second) => String(first.id).localeCompare(String(second.id)))) {
      const [product] = await tx.select().from(products).where(eq(products.id, text(item.id, "المنتج"))).for("update");
      if (!product) throw new ApiError(404, "المنتج غير موجود");
      const count = quantity(item.quantity);
      const cost = cents(item.cost);
      if (product.kind !== "standard") {
        if (!Array.isArray(item.serialNumbers) || item.serialNumbers.length !== count) throw new ApiError(400, "أدخل سيريالاً لكل قطعة مشتراة");
        await receiveSerials(tx, product, item.serialNumbers, actorId, `فاتورة شراء ${id}`, true);
      } else await tx.update(products).set({ quantity: sql`${products.quantity} + ${count}` }).where(eq(products.id, product.id));
      await tx.update(products).set({ costCents: cost }).where(eq(products.id, product.id));
      total += cost * count;
      if (!Number.isSafeInteger(total)) throw new ApiError(400, "قيمة الفاتورة أكبر من الحد المسموح");
      items.push({ id: product.id, name: product.name, quantity: count, cost: cost / 100, serialNumbers: item.serialNumbers || [] });
    }
    if (body.paymentType === "credit") await changeBalance(tx, "suppliers_", supplierId, total);
    const data = { id, supplier_id: supplierId, items, total: total / 100, payment_type: body.paymentType, created_at: new Date().toISOString() };
    await tx.insert(records).values({ tableName: "purchases_", id, data });
    return data;
  });
}

async function returnItems(body: any, actorId: string) {
  const requestId = text(body.requestId, "معرّف طلب المرتجع", 100);
  const reason = text(body.reason, "سبب المرتجع", 1000);
  const invoiceId = text(body.invoiceId, "الفاتورة");
  if (!["in_stock", "returned"].includes(body.status)) throw new ApiError(400, "حالة المرتجع غير صالحة");
  return database().transaction(async (tx) => {
    const [invoice] = await tx.select().from(invoices).where(eq(invoices.id, invoiceId)).for("update");
    if (!invoice) throw new ApiError(404, "الفاتورة غير موجودة");
    const previous = invoice.data.returns?.find((entry: any) => entry.requestId === requestId);
    if (previous) return { ...invoice.data, id: invoice.id, refund: previous.amount };
    if (invoice.data.status === "voided") throw new ApiError(409, "الفاتورة غير متاحة للمرتجع");
    const data = structuredClone(invoice.data);
    const remaining: any[] = body.all ? data.items.filter((item: any) => (item.returnedQuantity || 0) < item.quantity).map((item: any) => ({ productId: item.productId,
      quantity: item.quantity - (item.returnedQuantity || 0), serialNumbers: (item.serialNumbers || []).filter((number: string) => !(item.returnedSerials || []).includes(number)) })) : list(body.items);
    if (!remaining.length) throw new ApiError(409, "تم إرجاع الفاتورة بالكامل");
    let refund = 0;
    let profitRefund = 0;
    const originalSubtotal = data.items.reduce((sum: number, item: any) => sum + cents(item.price) * item.quantity, 0);
    const discountRatio = originalSubtotal ? cents(data.discount || 0) / originalSubtotal : 0;
    for (const requested of [...remaining].sort((first, second) => String(first.productId).localeCompare(String(second.productId)))) {
      const item = data.items.find((entry: any) => entry.productId === requested.productId);
      if (!item) throw new ApiError(400, "الصنف غير موجود بالفاتورة");
      const count = quantity(requested.quantity);
      if (count > item.quantity - (item.returnedQuantity || 0)) throw new ApiError(409, "الكمية أُرجعت بالفعل");
      const [product] = await tx.select().from(products).where(eq(products.id, item.productId)).for("update");
      if (!product) throw new ApiError(404, "المنتج غير موجود");
      const numbers = item.serialNumbers?.length ? list(requested.serialNumbers).map(serialNumber) : [];
      if (item.serialNumbers?.length && numbers.length !== count) throw new ApiError(400, "حدد السيريالات المرتجعة");
      for (const number of numbers) {
        if (!item.serialNumbers.includes(number) || (item.returnedSerials || []).includes(number)) throw new ApiError(409, "السيريال غير تابع للفاتورة أو أُرجع بالفعل");
        const [updated] = await tx.update(serials).set({ status: body.status, invoiceId: null }).where(and(eq(serials.serialNumber, number), eq(serials.invoiceId, invoiceId), eq(serials.status, "sold"))).returning();
        if (!updated) throw new ApiError(409, "السيريال لم يعد تابعاً لهذه العملية");
        await appendHistory(tx, updated.id, "return", actorId, reason, invoiceId, { status: body.status });
      }
      if (body.status === "in_stock") await tx.update(products).set({ quantity: sql`${products.quantity} + ${count}` }).where(eq(products.id, product.id));
      const value = Math.round(cents(item.price) * count * (1 - discountRatio));
      refund += value;
      profitRefund += value - cents(item.cost ?? product.costCents / 100) * count;
      item.returnedQuantity = (item.returnedQuantity || 0) + count;
      item.returnedSerials = [...(item.returnedSerials || []), ...numbers];
    }
    const fullyReturned = data.items.every((item: any) => item.returnedQuantity === item.quantity);
    if (fullyReturned) { refund = cents(data.total); profitRefund = Math.round(Number(data.profit || 0) * 100); }
    refund = Math.min(refund, cents(data.total));
    data.original_total ??= data.total;
    data.original_profit ??= data.profit;
    data.total = (cents(data.total) - refund) / 100;
    data.profit = (Math.round(Number(data.profit || 0) * 100) - profitRefund) / 100;
    data.returns = [...(data.returns || []), { requestId, reason, status: body.status, items: remaining, amount: refund / 100, actorId, created_at: new Date().toISOString() }];
    data.status = fullyReturned ? "voided" : "partially_returned";
    await tx.update(invoices).set({ data }).where(eq(invoices.id, invoiceId));
    if (data.customer_id) {
      await changeBalance(tx, "customers_", String(data.customer_id), -refund);
      const [payment] = await tx.select().from(records).where(and(eq(records.tableName, "customer_payments"), sql`${records.data}->>'invoice_id' = ${invoiceId}`, sql`${records.data}->>'type' = 'دين'`)).for("update");
      if (payment) await tx.update(records).set({ data: { ...payment.data, amount: data.total } }).where(and(eq(records.tableName, "customer_payments"), eq(records.id, payment.id)));
    }
    return { ...data, id: invoiceId, refund: refund / 100 };
  });
}

export default async (req: Request) => {
  try {
    if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
    if (!token) throw new ApiError(401, "يرجى تسجيل الدخول");
    const client = authenticatedClient(token);
    const { data: { user }, error } = await client.auth.getUser(token);
    if (error || !user) throw new ApiError(401, "انتهت جلسة تسجيل الدخول");
    const raw = await req.text();
    if (raw.length > 1000000) throw new ApiError(413, "الطلب كبير جداً");
    let body;
    try { body = JSON.parse(raw); } catch { throw new ApiError(400, "طلب غير صالح"); }
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "طلب غير صالح");
    if (body.filters && (!Array.isArray(body.filters) || body.filters.length > 30)) throw new ApiError(400, "شروط البحث غير صالحة");
    const db = database();
    const [migration] = await db.select().from(settings).where(eq(settings.key, "migration"));
    let result;
    if (body.action === "setup") result = { ready: Boolean(migration), migration: migration?.data };
    else if (body.action === "import") result = migration?.data || await importLegacy(client, user.id);
    else {
      if (!migration) throw new ApiError(409, "استورد البيانات الحالية أولاً");
      switch (body.action) {
        case "query": result = await query(body, user.id); break;
        case "sale": result = await saveSale(body, user.id); break;
        case "purchase": result = await savePurchase(body, user.id); break;
        case "return": result = await returnItems(body, user.id); break;
        case "archive": result = (await db.select().from(invoices).where(sql`${invoices.data}->>'status' = 'voided'`).orderBy(desc(invoices.createdAt)).limit(100)).map((row) => ({ ...row.data, id: row.id, invoice_number: row.invoiceNumber })); break;
        case "backup": {
          result = { products: (await db.select().from(products)).map(productView),
            invoices: (await db.select().from(invoices)).map((row) => ({ ...row.data, id: row.id, invoice_number: row.invoiceNumber })),
            serials: await db.select().from(serials), serial_history: await db.select().from(serialHistory), records: await db.select().from(records) };
          break;
        }
        case "serials": result = await db.select().from(serials).where(eq(serials.productId, text(body.productId, "المنتج"))).orderBy(asc(serials.serialNumber)); break;
        case "lookup": {
          const code = text(body.code, "الباركود", 120);
          const [serial] = await db.select().from(serials).where(eq(serials.serialNumber, code.toUpperCase()));
          const [barcodedProduct] = await db.select().from(products).where(eq(products.barcode, code));
          if (serial && barcodedProduct && serial.productId !== barcodedProduct.id) throw new ApiError(409, "الكود يطابق باركود منتج وسيريال منتج آخر؛ اختر المنتج يدوياً وحدد السيريال");
          const [product] = serial ? await db.select().from(products).where(eq(products.id, serial.productId)) : [barcodedProduct];
          if (!product) throw new ApiError(404, "الباركود أو السيريال غير مسجل");
          result = { product: productView(product), serial: serial || null }; break;
        }
        case "register": result = await db.transaction(async (tx) => {
          const [product] = await tx.select().from(products).where(eq(products.id, text(body.productId, "المنتج"))).for("update");
          if (!product) throw new ApiError(404, "المنتج غير موجود");
          return receiveSerials(tx, product, body.serialNumbers, user.id, text(body.reason || "تسجيل سيريالات المخزون المستورد", "السبب", 1000), false);
        }); break;
        case "history": {
          const [serial] = await db.select().from(serials).where(eq(serials.serialNumber, serialNumber(body.serialNumber)));
          if (!serial) throw new ApiError(404, "السيريال غير موجود");
          result = { serial, history: await db.select().from(serialHistory).where(eq(serialHistory.serialId, serial.id)).orderBy(desc(serialHistory.createdAt)) }; break;
        }
        case "warranty": result = await db.transaction(async (tx) => {
          const [serial] = await tx.select().from(serials).where(eq(serials.serialNumber, serialNumber(body.serialNumber))).for("update");
          if (!serial) throw new ApiError(404, "السيريال غير موجود");
          const reason = text(body.reason, "تفاصيل الضمان", 1000);
          if (body.expiresOn && (!/^\d{4}-\d{2}-\d{2}$/.test(body.expiresOn) || !Number.isFinite(Date.parse(body.expiresOn)) || new Date(body.expiresOn).toISOString().slice(0, 10) !== body.expiresOn)) throw new ApiError(400, "تاريخ الضمان غير صالح");
          await appendHistory(tx, serial.id, "warranty", user.id, reason, serial.invoiceId, { expiresOn: body.expiresOn || null });
          return { saved: true };
        }); break;
        case "release-return": result = await db.transaction(async (tx) => {
          const number = serialNumber(body.serialNumber);
          const [current] = await tx.select().from(serials).where(eq(serials.serialNumber, number));
          if (!current) throw new ApiError(404, "السيريال غير موجود");
          await tx.select().from(products).where(eq(products.id, current.productId)).for("update");
          const [updated] = await tx.update(serials).set({ status: "in_stock" }).where(and(eq(serials.id, current.id), eq(serials.status, "returned"))).returning();
          if (!updated) throw new ApiError(409, "السيريال ليس في حالة مرتجع");
          await tx.update(products).set({ quantity: sql`${products.quantity} + 1` }).where(eq(products.id, current.productId));
          await appendHistory(tx, current.id, "return", user.id, text(body.reason, "سبب إرجاعه للمخزن", 1000), null, { status: "in_stock", released: true });
          return { saved: true };
        }); break;
        default: throw new ApiError(400, "عملية غير صالحة");
      }
    }
    return Response.json({ data: result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    const cause = error.cause || error;
    const duplicate = cause.code === "23505";
    const foreign = cause.code === "23503";
    const status = error instanceof ApiError ? error.status : duplicate || foreign ? 409 : 500;
    const message = error instanceof ApiError ? error.message : duplicate ? "السيريال أو الباركود أو رقم الفاتورة مكرر؛ لم تُحفظ أي تغييرات" : foreign ? "السجل مرتبط بتاريخ حركة؛ لا يمكن حذفه" : "تعذر حفظ العملية؛ لم تُحفظ تغييرات جزئية. يرجى إعادة المحاولة";
    return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
};

export const config: Config = { path: "/api/erp" };
