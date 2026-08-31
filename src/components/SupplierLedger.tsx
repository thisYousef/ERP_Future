import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase/info";
import {
  Search,
  Eye,
  X,
  Calculator,
  ArrowUpCircle,
  ArrowDownCircle,
  Printer,
} from "lucide-react";

export function SupplierLedger() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [ledgerData, setLedgerData] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    totalPurchases: 0,
    totalPayments: 0,
    balance: 0,
  });
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null); // لتخزين الفاتورة المختارة للعرض
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const fetchSuppliers = async () => {
    const { data } = await supabase
      .from("suppliers_")
      .select("*")
      .order("name");
    setSuppliers(data || []);
  };

  const generateLedger = async () => {
    if (!selectedSupplier) return;
    setLoading(true);

    try {
      // 1. جلب المشتريات (كل الأنواع: نقدي وآجل)
      const { data: purchases } = await supabase
        .from("purchases_")
        .select("*")
        .eq("supplier_id", selectedSupplier);

      // 2. جلب السدادات اللاحقة
      const { data: payments } = await supabase
        .from("supplier_payments")
        .select("*")
        .eq("supplier_id", selectedSupplier);

      // --- الحسبة الذكية ---

      // إجمالي المشتريات (كل الفواتير التي دخلت المخزن)
      const totalPurchases = (purchases || []).reduce(
        (sum, p) => sum + Number(p.total || 0),
        0
      );

      // إجمالي المدفوعات النقدي (الفواتير التي تم دفعها فوراً)
      const totalCashPurchases = (purchases || [])
        .filter((p) => p.payment_type === "cash") // تأكد أن اسم العمود payment_type كما سميناه سابقاً
        .reduce((sum, p) => sum + Number(p.total || 0), 0);

      // إجمالي السدادات اللاحقة (من صفحة السداد)
      const totalLatePayments = (payments || []).reduce(
        (sum, pay) => sum + Number(pay.amount || 0),
        0
      );

      // إجمالي كل ما تم دفعه للمورد فعلياً
      const finalTotalPaid = totalCashPurchases + totalLatePayments;

      // الرصيد المتبقي = إجمالي المشتريات - إجمالي ما تم دفعه فعلياً
      const remainingBalance = totalPurchases - finalTotalPaid;

      setSummary({
        totalPurchases,
        totalPayments: finalTotalPaid, // هذا الرقم سيشمل الكاش والسداد
        balance: remainingBalance,
      });

      // دمج الحركات للعرض في الجدول
      const combined = [
        ...(purchases || []).map((p) => ({
          date: p.created_at,
          type: "purchase",
          payment_type: p.payment_type, // 'cash' أو 'credit'
          amount: Number(p.total),
          ref: `${p.invoice_number || "فاتورة"} (${
            p.payment_type === "cash" ? "نقدي" : "آجل"
          })`,
          items: p.items,
        })),
        ...(payments || []).map((pay) => ({
          date: pay.created_at,
          type: "payment",
          amount: Number(pay.amount),
          ref: pay.notes || "دفعة سداد مديونية",
          items: [],
        })),
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      setLedgerData(combined);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="p-6 space-y-6 rtl text-right bg-slate-50 min-h-screen">
      <div className="flex justify-between items-center no-print">
        <h1 className="text-2xl font-bold flex items-center gap-2 text-blue-900">
          <Calculator className="text-blue-600" /> كشف حساب المورد
        </h1>
        <button
          onClick={() => window.print()}
          className="bg-white border px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-slate-100 transition-all"
        >
          <Printer size={18} /> طباعة الكشف
        </button>
      </div>

      {/* منطقة اختيار المورد */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 no-print">
        <div className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 space-y-2">
            <label className="text-sm font-bold text-slate-600">
              اختر المورد
            </label>
            <select
              className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
              value={selectedSupplier}
              onChange={(e) => setSelectedSupplier(e.target.value)}
            >
              <option value="">-- ابحث عن مورد --</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.company})
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={generateLedger}
            className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all flex items-center gap-2"
          >
            <Search size={18} /> عرض الحركات
          </button>
        </div>
      </div>

      {ledgerData.length > 0 && (
        <div className="space-y-6 animate-in fade-in duration-500">
          {/* كروت الملخص */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-6 rounded-2xl border shadow-sm border-r-4 border-r-slate-400">
              <p className="text-sm text-slate-500 mb-1">إجمالي المشتريات</p>
              <p className="text-2xl font-black text-slate-800">
                {summary.totalPurchases.toLocaleString()} <small>ج.م</small>
              </p>
            </div>
            <div className="bg-white p-6 rounded-2xl border shadow-sm border-r-4 border-r-emerald-500">
              <p className="text-sm text-slate-500 mb-1">إجمالي المدفوعات</p>
              <p className="text-2xl font-black text-emerald-600">
                {summary.totalPayments.toLocaleString()} <small>ج.م</small>
              </p>
            </div>
            <div
              className={`p-6 rounded-2xl border shadow-sm border-r-4 ${
                summary.balance > 0
                  ? "border-r-red-500 bg-red-50"
                  : "border-r-emerald-500 bg-emerald-50"
              }`}
            >
              <p className="text-sm text-slate-500 mb-1">
                الرصيد المتبقي ( له )
              </p>
              <p
                className={`text-2xl font-black ${
                  summary.balance > 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {summary.balance.toLocaleString()} <small>ج.م</small>
              </p>
            </div>
          </div>

          {/* جدول الحركات */}
          <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
            <table className="w-full text-right border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b">
                <tr>
                  <th className="p-4">التاريخ</th>
                  <th className="p-4">نوع الحركة</th>
                  <th className="p-4">البيان</th>
                  <th className="p-4 text-center">القيمة</th>
                  <th className="p-4 text-center no-print">الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {ledgerData.map((item, idx) => (
                  <tr
                    key={idx}
                    className="border-b hover:bg-slate-50 transition-colors"
                  >
                    <td className="p-4 text-slate-500">
                      {new Date(item.date).toLocaleDateString("ar-EG", {
                        calendar: "gregory",
                      })}
                    </td>
                    <td className="p-4">
                      {item.type === "purchase" ? (
                        <span className="flex items-center gap-1 text-amber-600 font-bold">
                          <ArrowUpCircle size={16} /> شراء
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-emerald-600 font-bold">
                          <ArrowDownCircle size={16} /> سداد
                        </span>
                      )}
                    </td>
                    <td className="p-4 font-medium">{item.ref}</td>
                    <td
                      className={`p-4 text-center font-bold ${
                        item.type === "purchase"
                          ? "text-slate-900"
                          : "text-emerald-600"
                      }`}
                    >
                      {item.amount.toLocaleString()} ج.م
                    </td>
                    <td className="p-4 text-center no-print">
                      {item.type === "purchase" && (
                        <button
                          onClick={() => {
                            setSelectedInvoice(item);
                            setShowModal(true);
                          }}
                          className="text-blue-600 hover:bg-blue-50 px-3 py-1 rounded-lg flex items-center gap-1 mx-auto text-sm"
                        >
                          <Eye size={16} /> التفاصيل
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal تفاصيل الفاتورة */}
      {showModal && selectedInvoice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in zoom-in duration-200">
            <div className="p-6 border-b flex justify-between items-center bg-blue-600 text-white">
              <h3 className="text-xl font-bold">
                محتويات الفاتورة: {selectedInvoice.ref}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="hover:bg-blue-500 p-1 rounded-full transition-colors"
              >
                <X size={24} />
              </button>
            </div>
            <div className="p-6">
              <table className="w-full text-right border-collapse rounded-xl overflow-hidden">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3 border">اسم الصنف</th>
                    <th className="p-3 border text-center">الكمية</th>
                    <th className="p-3 border text-center">السعر</th>
                    <th className="p-3 border text-center">الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInvoice.items?.map((product: any, idx: number) => (
                    <tr key={idx}>
                      <td className="p-3 border font-medium">
                        {product.name || product.productName}
                      </td>
                      <td className="p-3 border text-center">
                        {product.quantity}
                      </td>
                      <td className="p-3 border text-center">
                        {Number(product.cost || product.price).toLocaleString()}{" "}
                        ج.م
                      </td>
                      <td className="p-3 border text-center font-bold">
                        {(
                          product.quantity * (product.cost || product.price)
                        ).toLocaleString()}{" "}
                        ج.م
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-6 flex justify-end">
                <div className="bg-slate-50 px-6 py-3 rounded-2xl border border-dashed border-slate-300">
                  <span className="text-slate-500 ml-4">
                    إجمالي قيمة الفاتورة:
                  </span>
                  <span className="text-2xl font-black text-blue-600">
                    {selectedInvoice.amount.toLocaleString()} ج.م
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
