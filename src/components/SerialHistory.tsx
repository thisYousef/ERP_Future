import { useRef, useState } from "react";
import { History, ShieldCheck, Undo2 } from "lucide-react";
import { BarcodeScanner } from "./BarcodeScanner";
import { erp, statusLabels } from "../utils/erp";

const eventLabels: Record<string, string> = { purchase: "شراء / استلام", sale: "بيع", return: "مرتجع", warranty: "ضمان" };

export function SerialHistory() {
  const [record, setRecord] = useState<any>(null);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("in_stock");
  const [expiresOn, setExpiresOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [archive, setArchive] = useState<any[] | null>(null);
  const pendingReturn = useRef<Record<string, any> | null>(null);
  const [retryPending, setRetryPending] = useState(false);

  async function lookup(number: string) {
    if (busy || retryPending) throw new Error("انتظر تأكيد عملية المرتجع");
    setError(""); setMessage("");
    const result = await erp({ action: "history", serialNumber: number });
    setRecord(result); setReason(""); setExpiresOn("");
  }
  async function refresh(number: string) { setRecord(await erp({ action: "history", serialNumber: number })); }

  async function perform(action: "return" | "warranty" | "release-return") {
    if (!record || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      if (!reason.trim()) throw Object.assign(new Error("أدخل سبب المرتجع أو تفاصيل الضمان"), { status: 400 });
      let body: Record<string, any> = { action, serialNumber: record.serial.serialNumber, reason, expiresOn };
      if (action === "return") {
        pendingReturn.current ??= { action, requestId: crypto.randomUUID(), invoiceId: record.serial.invoiceId, reason, status,
          items: [{ productId: record.serial.productId, quantity: 1, serialNumbers: [record.serial.serialNumber] }] };
        body = pendingReturn.current;
      }
      await erp(body);
      pendingReturn.current = null; setRetryPending(false);
      await refresh(record.serial.serialNumber);
      setReason(""); setMessage("تم تسجيل العملية في تاريخ السيريال.");
    } catch (error: any) {
      setError(error.message);
      if (action === "return") {
        if (error.status >= 400 && error.status < 500) { pendingReturn.current = null; setRetryPending(false); }
        else setRetryPending(true);
      }
    } finally { setBusy(false); }
  }

  return <div className="space-y-6 text-right" dir="rtl">
    <header className="flex items-center gap-3"><History size={30} className="text-blue-600" /><div><h1 className="text-2xl font-bold">تاريخ السيريال والضمان</h1><p className="text-sm text-slate-500">سجل دائم للشراء والبيع والمرتجع والضمان لكل جهاز</p></div></header>
    <section className="bg-white border rounded-2xl p-5"><BarcodeScanner onScan={lookup} autoFocus placeholder="امسح أو اكتب سيريال الجهاز" /></section>
    {error && <p role="alert" className="bg-red-50 text-red-700 p-4 rounded-lg">{error}</p>}
    {message && <p role="status" className="bg-emerald-50 text-emerald-800 p-4 rounded-lg">{message}</p>}
    {record ? <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <section className="lg:col-span-2 bg-white border rounded-2xl p-5 space-y-5">
        <div className="flex justify-between flex-wrap gap-3"><h2 dir="ltr" className="font-mono font-bold break-all">{record.serial.serialNumber}</h2><span className="rounded-full bg-slate-100 px-3 py-1 text-sm">{statusLabels[record.serial.status]}</span></div>
        <ol className="space-y-4">{record.history.map((entry: any) => <li key={entry.id} className="border-r-2 border-blue-200 pr-4 py-2 space-y-1"><div className="flex gap-3 justify-between flex-wrap"><h3 className="font-bold">{eventLabels[entry.event]}</h3><time className="text-xs text-slate-500">{new Date(entry.createdAt).toLocaleString("ar-EG")}</time></div><p className="text-sm text-slate-700 whitespace-pre-wrap">{entry.reason}</p>{entry.invoiceId && <p className="text-xs text-slate-500 break-all">مرجع الفاتورة: {entry.invoiceId}</p>}{entry.details?.status && <p className="text-xs">الحالة: {statusLabels[entry.details.status]}</p>}{entry.details?.expiresOn && <p className="text-sm text-blue-700">انتهاء الضمان: {entry.details.expiresOn}</p>}</li>)}</ol>
        {!record.history.length && <p className="text-slate-500">لا توجد حركات مسجلة.</p>}
      </section>
      <section className="bg-white border rounded-2xl p-5 h-fit space-y-4">
        <h2 className="font-bold flex gap-2"><ShieldCheck size={20} /> مرتجع / ضمان</h2>
        <label className="block space-y-2"><span className="text-sm">السبب أو تفاصيل الضمان (إلزامي)</span><textarea disabled={busy || retryPending} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} rows={4} className="w-full border rounded-lg p-3" /></label>
        {record.serial.status === "sold" && <>
          <label className="block space-y-2"><span className="text-sm">حالة القطعة بعد المرتجع</span><select disabled={busy || retryPending} value={status} onChange={(event) => setStatus(event.target.value)} className="w-full border rounded-lg p-3"><option value="in_stock">في المخزون — قابلة للبيع</option><option value="returned">مرتجع قيد الفحص — غير قابلة للبيع</option></select></label>
          {retryPending && <p className="text-sm text-amber-800">لم يصل التأكيد. أعد نفس الطلب دون تغيير البيانات.</p>}
          <button disabled={busy || !reason.trim()} onClick={() => perform("return")} className="flex gap-2 items-center justify-center w-full bg-blue-600 text-white rounded-lg py-3 disabled:opacity-50"><Undo2 size={18} />{retryPending ? "إعادة تأكيد المرتجع" : "إرجاع القطعة وتعديل الفاتورة"}</button>
        </>}
        {record.serial.status === "returned" && <button disabled={busy || !reason.trim()} onClick={() => perform("release-return")} className="w-full bg-blue-600 text-white rounded-lg py-3 disabled:opacity-50">إعادة القطعة للمخزون بعد الفحص</button>}
        <label className="block space-y-2"><span className="text-sm">تاريخ انتهاء الضمان (اختياري)</span><input type="date" disabled={busy || retryPending} value={expiresOn} onChange={(event) => setExpiresOn(event.target.value)} className="w-full border rounded-lg p-3" /></label>
        <button disabled={busy || retryPending || !reason.trim()} onClick={() => perform("warranty")} className="w-full border border-blue-200 text-blue-700 rounded-lg py-3 disabled:opacity-50">تسجيل متابعة الضمان</button>
      </section>
    </div> : <section className="bg-white border rounded-2xl p-12 text-center text-slate-500">امسح السيريال لعرض حركة الجهاز وإدارة المرتجعات والضمان.</section>}
    <section className="bg-white border rounded-2xl p-5 space-y-4">
      <button disabled={busy} onClick={async () => { try { setArchive(await erp({ action: "archive" })); } catch (error: any) { setError(error.message); } }} className="text-blue-700 font-semibold">عرض أرشيف آخر 100 فاتورة مرتجعة بالكامل</button>
      {archive && <div className="space-y-3">{archive.length ? archive.map((invoice) => <article key={invoice.id} className="border rounded-lg p-4 space-y-2"><p dir="ltr" className="font-mono text-xs break-all">{invoice.invoice_number}</p><p className="text-sm">{invoice.customer_name} — القيمة الأصلية: {invoice.original_total} ج.م</p>{invoice.returns?.map((entry: any, index: number) => <p key={index} className="text-sm text-slate-600">{new Date(entry.created_at).toLocaleString("ar-EG")} — {entry.reason} — {statusLabels[entry.status]}</p>)}</article>) : <p className="text-sm text-slate-500">لا توجد فواتير مرتجعة بالكامل.</p>}</div>}
    </section>
  </div>;
}
