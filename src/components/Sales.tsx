import { useEffect, useRef, useState } from "react";
import { FileText, ShoppingCart, Trash2, Printer, Save } from "lucide-react";
import { fetchAllRows } from "../utils/supabase/info";
import { erp, kindLabels, printDocument } from "../utils/erp";
import { BarcodeScanner } from "./BarcodeScanner";

interface Product {
  id: string; name: string; price: number; quantity: number; kind: string; itemCategory: string; barcode: string;
}
interface SaleItem {
  productId: string; productName: string; quantity: number; price: number; serialNumbers: string[];
}

export function Sales() {
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [items, setItems] = useState<SaleItem[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [discount, setDiscount] = useState("0");
  const [selectedId, setSelectedId] = useState("");
  const [count, setCount] = useState("1");
  const [serialProduct, setSerialProduct] = useState<Product | null>(null);
  const [availableSerials, setAvailableSerials] = useState<any[]>([]);
  const [selectedSerials, setSelectedSerials] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryPending, setRetryPending] = useState(false);
  const [saved, setSaved] = useState<any>(null);
  const draft = useRef<Record<string, any> | null>(null);
  const invoicePrint = useRef<HTMLDivElement>(null);
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100;
  const total = subtotal - (Number(discount) || 0);

  async function load() {
    setLoading(true);
    try {
      const [stock, people] = await Promise.all([fetchAllRows<Product>("products_", "*", { orderColumn: "name" }), fetchAllRows("customers_", "*", { orderColumn: "name" })]);
      setProducts(stock); setCustomers(people);
    } catch (error: any) { setError(error.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  function addToCart(product: Product, amount: number, numbers: string[] = []) {
    if (busy || retryPending) throw new Error("انتظر تأكيد الفاتورة الحالية");
    if (!Number.isInteger(amount) || amount < 1) throw new Error("أدخل كمية صحيحة");
    const existing = items.find((item) => item.productId === product.id);
    if ((existing?.quantity || 0) + amount > product.quantity) throw new Error("الكمية المتاحة غير كافية");
    if (numbers.some((number) => existing?.serialNumbers.includes(number))) throw new Error("السيريال موجود بالفعل في الفاتورة");
    setItems((previous) => {
      const current = previous.find((item) => item.productId === product.id);
      return current ? previous.map((item) => item.productId === product.id ? { ...item, quantity: item.quantity + amount, serialNumbers: [...item.serialNumbers, ...numbers] } : item)
        : [...previous, { productId: product.id, productName: product.name, quantity: amount, price: product.price, serialNumbers: numbers }];
    });
    setError(""); setSaved(null);
  }

  async function selectSerials(product: Product) {
    const rows = await erp<any[]>({ action: "serials", productId: product.id });
    const existing = items.find((item) => item.productId === product.id)?.serialNumbers || [];
    setAvailableSerials(rows.filter((row) => row.status === "in_stock" && !existing.includes(row.serialNumber)));
    setSelectedSerials([]); setSerialProduct(product);
  }

  async function scan(code: string) {
    if (busy || retryPending) throw new Error("انتظر تأكيد الفاتورة الحالية");
    const result = await erp<{ product: Product; serial: any }>({ action: "lookup", code });
    if (result.serial) {
      if (result.serial.status !== "in_stock") throw new Error("السيريال مباع أو مرتجع قيد الفحص");
      addToCart(result.product, 1, [result.serial.serialNumber]); setSerialProduct(null);
    } else if (result.product.kind !== "standard") await selectSerials(result.product);
    else addToCart(result.product, 1);
  }

  async function addSelected() {
    setError("");
    try {
      const product = products.find((entry) => entry.id === selectedId);
      if (!product) throw new Error("اختر منتجاً");
      if (product.kind !== "standard") await selectSerials(product);
      else addToCart(product, Number(count));
    } catch (error: any) { setError(error.message); }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !items.length) return;
    setBusy(true); setError("");
    try {
      if (!draft.current) {
        if (!Number.isFinite(Number(discount)) || Number(discount) < 0 || total < 0) throw Object.assign(new Error("الخصم غير صالح"), { status: 400 });
        draft.current = { action: "sale", requestId: crypto.randomUUID(), items, discount: Number(discount), customerId: customerId || null,
          customerName: customers.find((customer) => customer.id === customerId)?.name || customerName || "عميل نقدي" };
      }
      const invoice = await erp(draft.current);
      setSaved(invoice); setItems([]); setDiscount("0"); setSelectedId(""); setCustomerId(""); setCustomerName("");
      setRetryPending(false); draft.current = null;
      await load();
    } catch (error: any) {
      setError(error.message);
      if (error.status >= 400 && error.status < 500) { draft.current = null; setRetryPending(false); }
      else setRetryPending(true);
    } finally { setBusy(false); }
  }

  const locked = busy || retryPending;
  return <div className="space-y-6 text-right" dir="rtl">
    <header className="flex items-center gap-3"><ShoppingCart className="text-blue-600" size={30} /><div><h1 className="text-2xl font-bold">نقطة البيع</h1><p className="text-sm text-slate-500">قارئ USB / لاسلكي أو كاميرا الهاتف — الحفظ يحجز المخزون والسيريالات معاً</p></div></header>
    <section className="bg-white border rounded-2xl p-5 space-y-3">
      <BarcodeScanner onScan={scan} autoFocus />
      <p className="text-xs text-slate-500">اضبط القارئ على إضافة Enter بعد كل قراءة. باركود المنتج يفتح اختيار السيريال؛ مسح السيريال يضيف القطعة مباشرة.</p>
    </section>
    {error && <p role="alert" className="bg-red-50 text-red-800 border border-red-200 rounded-xl p-4">{error}</p>}
    {retryPending && <p className="bg-amber-50 text-amber-900 rounded-xl p-4">لم يصل تأكيد الحفظ. أعد المحاولة بنفس الفاتورة؛ معرّف الطلب يمنع حفظها مرتين. لا تغيّر الأصناف حتى وصول التأكيد.</p>}
    {loading && <p role="status" className="text-slate-600">جاري تحميل المنتجات والعملاء...</p>}
    <form onSubmit={save} className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <div className="xl:col-span-2 space-y-5">
        <fieldset disabled={locked} className="bg-white border rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 disabled:opacity-60">
          <label className="sm:col-span-2 space-y-2"><span className="text-sm font-semibold">اختيار المنتج يدوياً</span><select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="w-full border rounded-lg p-3"><option value="">اختر المنتج</option>{products.filter((product) => product.quantity > 0).map((product) => <option key={product.id} value={product.id}>{product.name} — {kindLabels[product.kind]} — {product.quantity} قطعة</option>)}</select></label>
          <label className="space-y-2"><span className="text-sm font-semibold">الكمية (منتج عادي)</span><input type="number" min="1" step="1" value={count} onChange={(event) => setCount(event.target.value)} className="w-full border rounded-lg p-3" /></label>
          <button type="button" onClick={addSelected} className="bg-blue-50 text-blue-700 border border-blue-200 px-4 py-2 rounded-lg">إضافة / اختيار السيريال</button>
        </fieldset>
        {serialProduct && <section className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold">اختر سيريالات {serialProduct.name}</h2>
          {!availableSerials.length && <p className="text-sm">لا توجد سيريالات متاحة. سجل سيريالات المخزون من شاشة المنتجات قبل البيع.</p>}
          <div className="max-h-48 overflow-auto grid sm:grid-cols-2 gap-2">{availableSerials.map((serial) => <label key={serial.id} className="bg-white border rounded-lg p-3 flex gap-2 items-center"><input disabled={locked} type="checkbox" checked={selectedSerials.includes(serial.serialNumber)} onChange={(event) => setSelectedSerials((previous) => event.target.checked ? [...previous, serial.serialNumber] : previous.filter((number) => number !== serial.serialNumber))} /><span dir="ltr" className="font-mono text-sm">{serial.serialNumber}</span></label>)}</div>
          <button type="button" disabled={locked || !selectedSerials.length} onClick={() => { try { addToCart(serialProduct, selectedSerials.length, selectedSerials); setSerialProduct(null); } catch (error: any) { setError(error.message); } }} className="bg-blue-600 text-white rounded-lg px-4 py-2 disabled:opacity-50">إضافة {selectedSerials.length} قطعة</button>
          <button type="button" onClick={() => setSerialProduct(null)} className="px-4 py-2">إغلاق</button>
        </section>}
        <section className="bg-white border rounded-2xl overflow-hidden">
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-4 text-right">المنتج / السيريال</th><th className="p-4">الكمية</th><th className="p-4">السعر</th><th className="p-4">الإجمالي</th><th className="p-4">حذف</th></tr></thead><tbody>{items.map((item) => <tr key={item.productId} className="border-t"><td className="p-4 font-semibold">{item.productName}<p dir="ltr" className="font-mono text-xs text-slate-500 break-all mt-1">{item.serialNumbers.join(" / ")}</p></td><td className="p-4 text-center">{item.quantity}</td><td className="p-4 text-center">{item.price.toLocaleString()} ج.م</td><td className="p-4 text-center font-bold">{(item.price * item.quantity).toLocaleString()} ج.م</td><td className="p-4"><button type="button" disabled={locked} aria-label={`حذف ${item.productName}`} onClick={() => setItems((previous) => previous.filter((entry) => entry.productId !== item.productId))} className="text-red-600 disabled:opacity-50"><Trash2 size={18} /></button></td></tr>)}</tbody></table></div>
          {!items.length && <p className="text-center text-slate-500 py-12">امسح منتجاً أو سيريالاً لبدء الفاتورة.</p>}
        </section>
      </div>
      <aside className="bg-white border rounded-2xl p-5 space-y-5 h-fit">
        <h2 className="font-bold flex gap-2"><FileText size={20} /> بيانات الفاتورة</h2>
        <fieldset disabled={locked} className="space-y-4">
          <label className="block space-y-2"><span className="text-sm">العميل (دين) / نقدي</span><select value={customerId} onChange={(event) => setCustomerId(event.target.value)} className="w-full border rounded-lg p-3"><option value="">عميل نقدي</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
          {!customerId && <label className="block space-y-2"><span className="text-sm">اسم العميل النقدي</span><input value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="w-full border rounded-lg p-3" placeholder="عميل نقدي" /></label>}
          <label className="block space-y-2"><span className="text-sm">الخصم (ج.م)</span><input type="number" min="0" step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)} className="w-full border rounded-lg p-3" /></label>
        </fieldset>
        <div className="border-t pt-4 space-y-3"><p className="flex justify-between text-slate-600"><span>المجموع</span><span>{subtotal.toLocaleString()} ج.م</span></p><p className="flex justify-between font-bold text-xl"><span>الإجمالي</span><span>{total.toLocaleString()} ج.م</span></p></div>
        <p className="text-xs text-slate-500">الرقم النهائي والسعر الحالي يتم تأكيدهما على الخادم عند الحفظ.</p>
        <button type="submit" disabled={busy || !items.length} className="bg-blue-600 text-white rounded-lg px-4 py-3 w-full flex items-center justify-center gap-2 disabled:opacity-50"><Save size={18} />{busy ? "جاري الحفظ..." : retryPending ? "إعادة تأكيد الحفظ" : "حفظ الفاتورة"}</button>
      </aside>
    </form>
    {saved && <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4">
      <p role="status" className="font-bold text-emerald-800">تم حفظ الفاتورة والمخزون بنجاح.</p>
      <div ref={invoicePrint} className="space-y-3 bg-white rounded-lg p-4"><h1 className="font-bold">فاتورة مبيعات</h1><p dir="ltr" className="text-xs font-mono break-all">{saved.invoice_number}</p><p>العميل: {saved.customer_name}</p><p>التاريخ: {new Date(saved.created_at).toLocaleString("ar-EG")}</p><table className="w-full text-sm"><thead><tr><th>المنتج</th><th>السيريال</th><th>الكمية</th><th>السعر</th></tr></thead><tbody>{saved.items.map((item: SaleItem) => <tr key={item.productId}><td>{item.productName}</td><td dir="ltr">{item.serialNumbers?.join(" / ")}</td><td>{item.quantity}</td><td>{item.price}</td></tr>)}</tbody></table><p>الخصم: {saved.discount} ج.م — الإجمالي: {saved.total} ج.م</p></div>
      <button onClick={() => { try { if (invoicePrint.current) printDocument(saved.invoice_number, invoicePrint.current); } catch (error: any) { setError(error.message); } }} className="flex gap-2 text-emerald-800"><Printer size={18} /> طباعة الفاتورة مع السيريالات</button>
    </section>}
  </div>;
}
