import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase/info";
import { Plus, Trash2, Receipt } from "lucide-react";
import Swal from "sweetalert2";

export function Expenses() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // حقول النموذج
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("عام");

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("expenses_")
        .select("*")
        .order("date", { ascending: false });
      if (error) throw error;
      setExpenses(data || []);
    } catch (error: any) {
      console.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from("expenses_")
        .insert([{ title, amount: parseFloat(amount), category }]);
      if (error) throw error;

      Swal.fire("تم!", "تم تسجيل المصروف بنجاح", "success");
      setTitle("");
      setAmount("");
      fetchExpenses();
    } catch (error: any) {
      Swal.fire("خطأ", error.message, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteExpense = async (id: string) => {
    const result = await Swal.fire({
      title: "هل أنت متأكد؟",
      text: "لن تتمكن من استعادة هذا السجل!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "نعم، احذف",
      cancelButtonText: "إلغاء",
    });

    if (result.isConfirmed) {
      await supabase.from("expenses_").delete().eq("id", id);
      fetchExpenses();
    }
  };

  return (
    <div className="p-6 space-y-8 animate-fade-in">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <h2 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <Receipt className="text-red-500" /> تسجيل مصروف جديد
        </h2>

        <form
          onSubmit={handleAddExpense}
          className="grid grid-cols-1 md:grid-cols-4 gap-4"
        >
          <input
            type="text"
            placeholder="بيان المصروف (مثلاً: فاتورة كهرباء)"
            className="p-3 border rounded-xl focus:ring-2 focus:ring-red-500 outline-none"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            type="number"
            placeholder="المبلغ"
            className="p-3 border rounded-xl focus:ring-2 focus:ring-red-500 outline-none"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <select
            className="p-3 border rounded-xl outline-none"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="عام">عام</option>
            <option value="رواتب">رواتب</option>
            <option value="إيجار">إيجار</option>
            <option value="فواتير">فواتير (كهرباء/مياه)</option>
            <option value="صيانة">صيانة</option>
          </select>
          <button
            disabled={isSubmitting}
            className="bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
          >
            <Plus size={20} />{" "}
            {isSubmitting ? "جاري الحفظ..." : "إضافة المصروف"}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-right">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="p-4">التاريخ</th>
              <th className="p-4">البيان</th>
              <th className="p-4">الفئة</th>
              <th className="p-4">المبلغ</th>
              <th className="p-4">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((exp) => (
              <tr key={exp.id} className="border-b hover:bg-slate-50">
                <td className="p-4 text-slate-500">
                  {new Date(exp.date).toLocaleDateString("ar-EG", {
                    calendar: "gregory",
                  })}
                </td>
                <td className="p-4 font-bold">{exp.title}</td>
                <td className="p-4">
                  <span className="bg-slate-100 px-2 py-1 rounded-md text-xs">
                    {exp.category}
                  </span>
                </td>
                <td className="p-4 text-red-600 font-bold">
                  {exp.amount.toLocaleString()} ج.م
                </td>
                <td className="p-4">
                  <button
                    onClick={() => deleteExpense(exp.id)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
