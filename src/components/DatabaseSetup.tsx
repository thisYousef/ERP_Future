import { useEffect, useState } from "react";
import { Database, RefreshCw } from "lucide-react";
import { erp } from "../utils/erp";

export function DatabaseSetup({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function check() {
    setLoading(true); setError("");
    try { setReady((await erp({ action: "setup" })).ready); }
    catch (error: any) { setError(error.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { check(); }, []);
  async function importData() {
    setBusy(true); setError("");
    try { await erp({ action: "import" }); setReady(true); }
    catch (error: any) { setError(error.message); }
    finally { setBusy(false); }
  }
  if (ready) return <>{children}</>;
  return <main className="min-h-screen bg-slate-50 grid place-items-center p-6" dir="rtl">
    <section className="max-w-xl w-full bg-white rounded-2xl border border-slate-200 p-8 space-y-5 shadow-sm">
      <Database className="w-10 h-10 text-blue-600" />
      <h1 className="text-2xl font-bold">تجهيز المخزون والبيع بالباركود</h1>
      <p className="text-slate-600 leading-7">يتم نسخ المنتجات والفواتير والعملاء والموردين والأرصدة والمشتريات والمصروفات إلى قاعدة Netlify. تبقى البيانات الأصلية دون حذف، وبعد نجاح الاستيراد تستخدم جميع الشاشات البيانات الجديدة.</p>
      <p className="rounded-lg bg-amber-50 text-amber-900 p-4 text-sm leading-6">أوقف البيع والتعديل في النسخة القديمة أثناء الاستيراد. بعد الاستيراد راجع نوع الكاميرات وDVR وسجل سيريال كل قطعة موجودة قبل بيعها. لا يتم اختراع سيريالات للمخزون القديم.</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {loading ? <p role="status">جاري فحص قاعدة البيانات...</p> : <div className="flex gap-3 flex-wrap">
        <button disabled={busy} onClick={importData} className="rounded-lg bg-blue-600 text-white px-5 py-3 disabled:opacity-50">{busy ? "جاري الاستيراد الآمن..." : "استيراد البيانات الحالية والمتابعة"}</button>
        <button disabled={busy} onClick={check} className="rounded-lg border px-4 py-3 flex gap-2"><RefreshCw size={18} /> إعادة الفحص</button>
      </div>}
    </section>
  </main>;
}
