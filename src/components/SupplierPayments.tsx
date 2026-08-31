import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase/info";
import { Wallet, Send, History } from "lucide-react";
import Swal from "sweetalert2";

export function SupplierPayments() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // حقول السداد
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    // جلب الموردين الذين لديهم مديونية فقط أو الجميع
    const { data: sups } = await supabase
      .from("suppliers_")
      .select("*")
      .order("name");
    // جلب آخر 10 عمليات سداد
    const { data: pays } = await supabase
      .from("supplier_payments")
      .select("*, suppliers_(name)")
      .order("created_at", { ascending: false })
      .limit(10);

    setSuppliers(sups || []);
    setPayments(pays || []);
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier || selectedSupplier === "") {
      Swal.fire("تنبيه", "يرجى اختيار المورد أولاً", "warning");
      return;
    }
    if (isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      Swal.fire("تنبيه", "يرجى إدخال مبلغ صالح للسداد", "warning");
      return;
    }
    setLoading(true);
    try {
      const payAmount = parseFloat(amount);
      const supplier = suppliers.find((s) => s.id === selectedSupplier);
      if (payAmount > supplier?.balance) {
        Swal.fire(
          "خطأ",
          "المبلغ المدفوع أكبر من المديونية الحالية للمورد",
          "error"
        );
        setLoading(false);
        return;
      }

      // 1. تسجيل عملية السداد
      const { error: payError } = await supabase
        .from("supplier_payments")
        .insert([
          {
            supplier_id: selectedSupplier,
            amount: payAmount,
            notes: notes,
          },
        ]);
      if (payError) throw payError;

      // 2. تحديث رصيد المورد (طرح المبلغ من المديونية)
      const newBalance = (supplier?.balance || 0) - payAmount;
      const { error: supError } = await supabase
        .from("suppliers_")
        .update({ balance: newBalance })
        .eq("id", selectedSupplier);
      if (supError) throw supError;

      Swal.fire(
        "تم السداد!",
        `تم خصم ${payAmount} ج.م من حساب ${supplier?.name}`,
        "success"
      );

      // إعادة تعيين الحقول وتحديث البيانات
      setAmount("");
      setNotes("");
      setSelectedSupplier("");
      loadData();
    } catch (error: any) {
      Swal.fire("خطأ", error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6 rtl text-right bg-slate-50 min-h-screen">
      <h1 className="text-2xl font-bold flex items-center gap-2 text-emerald-700">
        <Wallet /> سداد مديونيات الموردين
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* نموذج السداد */}
        <div className="lg:col-span-1 bg-white p-6 rounded-2xl border shadow-sm h-fit">
          <h2 className="font-bold mb-4 flex items-center gap-2 text-slate-700">
            <Send size={18} /> تسجيل دفعة جديدة
          </h2>
          <form onSubmit={handlePayment} className="space-y-4">
            <div>
              <label className="block text-sm mb-1">اختر المورد</label>
              <select
                className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                value={selectedSupplier}
                onChange={(e) => setSelectedSupplier(e.target.value)}
                required
              >
                <option value="">-- اختر مورد --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (المديونية: {s.balance.toLocaleString()} ج.م)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm mb-1">المبلغ المدفوع</label>
              <input
                type="number"
                className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="0.00"
                value={amount}
                min={1}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-sm mb-1">ملاحظات</label>
              <textarea
                className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="رقم الإيصال أو طريقة الدفع..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <button
              disabled={loading}
              className="w-full bg-emerald-600 text-white py-2 rounded-lg font-bold hover:bg-emerald-700 transition-colors"
            >
              {loading ? "جاري المعالجة..." : "تأكيد عملية السداد"}
            </button>
          </form>
        </div>

        {/* سجل آخر العمليات */}
        <div className="lg:col-span-2 bg-white rounded-2xl border shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b font-bold flex items-center gap-2">
            <History size={18} /> آخر عمليات السداد
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead className="bg-slate-100 text-xs">
                <tr>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">المورد</th>
                  <th className="p-3">المبلغ</th>
                  <th className="p-3">ملاحظات</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b hover:bg-slate-50 text-sm">
                    <td className="p-3 text-slate-500">
                      {new Date(p.created_at).toLocaleDateString("ar-EG", {
                        calendar: "gregory",
                      })}
                    </td>
                    <td className="p-3 font-bold">{p.suppliers_?.name}</td>
                    <td className="p-3 text-emerald-600 font-bold">
                      {p.amount.toLocaleString()} ج.م
                    </td>
                    <td className="p-3 text-slate-400 text-xs">
                      {p.notes || "-"}
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-10 text-center text-slate-400">
                      لا توجد عمليات سداد مسجلة بعد
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
