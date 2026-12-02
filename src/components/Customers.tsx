import { useEffect, useState } from "react";
import { Plus, Trash2, DollarSign, Eye } from "lucide-react";
import { supabase } from "@/utils/supabase/info";
import Swal from "sweetalert2";

interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  balance: number;
  transactionsCount?: number;
  created_at: string;
}

export function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
  });
  const [paymentData, setPaymentData] = useState({
    type: "دين" as "سداد" | "دين",
    amount: "",
    description: "",
  });
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [customerHistory, setCustomerHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    const { data, error } = await supabase
      .from("customers_")
      .select(
        `
      *,
      customer_payments (count)
    `
      )
      .order("name", { ascending: true });

    if (!error) {
      // Supabase يعيد count كمصفوفة، نحولها لرقم بسيط
      const formattedData = data.map((c) => ({
        ...c,
        transactionsCount: c.customer_payments?.[0]?.count || 0,
      }));
      setCustomers(formattedData);
    } else {
      Swal.fire("خطأ", error.message || "فشل جلب العملاء", "error");
    }
    setLoading(false);
  };
  const fetchCustomerHistory = async (customerId: string) => {
    try {
      setLoadingHistory(true);

      // 1. جلب المبيعات
      const { data: sales, error: salesError } = await supabase
        .from("sales_")
        .select("*")
        .eq("customer_id", customerId);

      // 2. جلب المدفوعات والديون
      const { data: payments, error: paymentsError } = await supabase
        .from("customer_payments")
        .select("*")
        .eq("customer_id", customerId);

      if (salesError || paymentsError) throw salesError || paymentsError;

      // 3. الدمج الذكي لمنع التكرار مع إظهار التفاصيل الكاملة
      const history = [
        // معالجة الفواتير القادمة من جدول المبيعات
        ...(sales || []).map((s) => ({
          ...s,
          displayType: "عملية شراء",
          transactionType: "دين", // النوع المطلوب
          invoiceNo: s.invoice_number, // رقم الفاتورة
          amount: s.total,
          isSale: true,
          // تجميع المنتجات في سطر واحد للعرض
          description: `فاتورة رقم: ${s.invoice_number}`,
        })),

        // معالجة المدفوعات والديون اليدوية (استثناء المرتبط بفاتورة لمنع التكرار)
        ...(payments || [])
          .filter((p) => !p.invoice_id)
          .map((p) => ({
            ...p,
            displayType:
              p.type === "سداد" || p.type === "payment"
                ? "سداد نقدي"
                : "مديونية يدوية",
            transactionType:
              p.type === "سداد" || p.type === "payment" ? "سداد" : "دين",
            invoiceNo: "---",
            amount: p.amount,
            isSale: false,
            description: p.description,
          })),
      ].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setCustomerHistory(history);
    } catch (error: any) {
      console.error("History Error:", error.message);
      Swal.fire("خطأ", "فشل جلب البيانات", "error");
    } finally {
      setLoadingHistory(false);
    }
  };
  const openDetails = async (customer: Customer) => {
    setViewingCustomer(customer); // حفظ بيانات العميل لعرض اسمه في العنوان
    setIsModalOpen(true); // فتح النافذة فوراً (تظهر شاشة تحميل)

    // استدعاء دالة جلب التاريخ التي شرحناها سابقاً
    await fetchCustomerHistory(customer.id);
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data, error } = await supabase
        .from("customers_")
        .insert([
          {
            name: formData.name,
            phone: formData.phone,
            balance: 0, // الرصيد الابتدائي
          },
        ])
        .select();

      if (error) throw error;

      fetchCustomers();
      resetForm();
      Swal.fire("تم!", "تمت إضافة العميل بنجاح", "success");
    } catch (error: any) {
      console.error("Error creating customer:", error.message);
      Swal.fire("خطأ", "فشل إضافة العميل", "error");
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    const amount = parseFloat(paymentData.amount);
    if (isNaN(amount) || amount <= 0)
      return Swal.fire("خطأ", "يرجى إدخال مبلغ صحيح", "error");

    // المنطق المالي:
    const balanceAdjustment = paymentData.type === "دين" ? amount : -amount;
    try {
      setLoading(true);

      // 1. تسجيل العملية في جدول المدفوعات
      const { error: paymentError } = await supabase
        .from("customer_payments")
        .insert([
          {
            customer_id: selectedCustomer.id,
            amount: amount,
            type: paymentData.type === "دين" ? "دين" : "سداد",
            description: paymentData.description,
          },
        ]);

      if (paymentError) throw paymentError;

      // 2. تحديث الرصيد باستخدام عملية حسابية (لحماية البيانات)
      // نفضل جلب الرصيد الحالي من السيرفر فوراً قبل التحديث
      const { data: latestCustomer } = await supabase
        .from("customers_")
        .select("balance")
        .eq("id", selectedCustomer.id)
        .single();

      const newBalance = (latestCustomer?.balance || 0) + balanceAdjustment;

      const { error: customerError } = await supabase
        .from("customers_")
        .update({ balance: newBalance })
        .eq("id", selectedCustomer.id);

      if (customerError) throw customerError;

      await fetchCustomers();
      setShowPaymentForm(false);
      setPaymentData({ type: "دين", amount: "", description: "" });
      Swal.fire("تم!", "تم تحديث الحساب بنجاح", "success");
    } catch (error: any) {
      Swal.fire("خطأ", error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const result = await Swal.fire({
      title: "هل أنت متأكد؟",
      text: "سيتم حذف العميل وكافة سجلاته!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "نعم، احذف",
      cancelButtonText: "إلغاء",
    });

    if (result.isConfirmed) {
      try {
        const { error } = await supabase
          .from("customers_")
          .delete()
          .eq("id", id);
        if (error) throw error;

        setCustomers((prev) => prev.filter((c) => c.id !== id));
        Swal.fire("تم الحذف!", "تم حذف العميل بنجاح", "success");
      } catch (error: any) {
        console.error("Error deleting customer:", error.message);
        Swal.fire("خطأ", "لا يمكن حذف العميل المرتبط بعمليات", "error");
      }
    }
  };

  const resetForm = () => {
    setFormData({ name: "", phone: "", email: "" });
    setShowForm(false);
  };

  const filteredCustomers = customers.filter(
    (customer) =>
      customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.phone.includes(searchTerm)
  );

  return (
    <div className="p-4 md:p-8 bg-gray-50 min-h-screen rtl" dir="rtl">
      {/* الهيدر وأدوات البحث */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">إدارة العملاء</h1>
          <p className="text-slate-500 text-sm">
            إجمالي العملاء: {filteredCustomers.length}
          </p>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="ابحث بالاسم أو الهاتف..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-cyan-500 outline-none w-full md:w-64"
          />
          <button
            onClick={() => setShowForm(true)}
            className="bg-cyan-600 text-white px-4 py-2 rounded-lg hover:bg-cyan-700 transition-colors flex items-center gap-2"
          >
            <Plus className="w-5 h-5" /> إضافة عميل
          </button>
        </div>
      </div>
      {/* Modal إضافة عميل جديد */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-[2rem] w-full max-w-lg shadow-2xl border border-blue-50 overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* رأس المودال */}
            <div className="bg-wheat-600 p-6 flex justify-between items-center">
              <div>
                <h3 className="text-xl font-black">إضافة عميل جديد</h3>
                <p className="text-xs mt-1">
                  أدخل بيانات العميل بدقة لسهولة التواصل
                </p>
              </div>
              <button
                onClick={resetForm}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <span className="text-2xl text-red-600">✕</span>
              </button>
            </div>

            {/* محتوى النموذج */}
            <form onSubmit={handleSubmit} className="p-8 space-y-5">
              <div className="space-y-4">
                {/* حقل الاسم */}
                <div className="space-y-1">
                  <label className="text-sm font-bold text-slate-700 block pr-1">
                    اسم العميل بالكامل
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: محمد أحمد علي"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-right"
                  />
                </div>

                {/* حقل الهاتف */}
                <div className="space-y-1">
                  <label className="text-sm font-bold text-slate-700 block pr-1">
                    رقم الهاتف (11 رقم)
                  </label>
                  <input
                    type="tel"
                    required
                    pattern="[0-9]{11}"
                    placeholder="01xxxxxxxxx"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-right"
                  />
                </div>

                {/* حقل البريد */}
                <div className="space-y-1">
                  <label className="text-sm font-bold text-slate-700 block pr-1">
                    البريد الإلكتروني (اختياري)
                  </label>
                  <input
                    type="email"
                    placeholder="customer@example.com"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-right"
                  />
                </div>
              </div>

              {/* أزرار التحكم */}
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all active:scale-[0.98]"
                >
                  تأكيد الإضافة
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-6 bg-slate-100 text-slate-600 font-bold py-3.5 rounded-2xl hover:bg-slate-200 transition-all"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* الجدول الرئيسي */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead className="bg-slate-50 border-b border-gray-200">
              <tr>
                <th className="p-4 font-semibold text-slate-700">
                  بيانات العميل
                </th>
                <th className="p-4 font-semibold text-slate-700">رقم الهاتف</th>
                <th className="p-4 font-semibold text-slate-700 text-center">
                  الرصيد المالي
                </th>
                <th className="p-4 font-semibold text-slate-700 text-center">
                  الإجراءات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="p-20 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-600"></div>
                      <span className="text-slate-500">
                        جاري تحميل البيانات...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : filteredCustomers.length > 0 ? (
                filteredCustomers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="p-4">
                      <div className="font-bold text-slate-800">
                        {customer.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {customer.email || "بدون بريد"}
                      </div>
                    </td>
                    <td className="p-4 text-slate-600 font-mono text-sm">
                      {customer.phone}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex flex-col items-center">
                        <span
                          className={`text-sm font-bold px-3 py-1 rounded-full ${
                            customer.balance > 0
                              ? "bg-red-50 text-red-600"
                              : customer.balance < 0
                              ? "bg-green-50 text-green-600"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {customer.balance === 0
                            ? "خالص"
                            : `${
                                customer.balance > 0 ? "عليه" : "له"
                              } ${Math.abs(customer.balance).toLocaleString(
                                "ar-EG"
                              )} ج.م`}
                        </span>
                        <span className="text-[10px] text-slate-400 mt-1">
                          العمليات: {customer.transactionsCount}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => {
                            setSelectedCustomer(customer);
                            setShowPaymentForm(true);
                          }}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="إضافة معاملة"
                        >
                          <DollarSign className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => openDetails(customer)}
                          className="p-2 text-cyan-600 hover:bg-cyan-50 rounded-lg transition-colors"
                          title="كشف حساب"
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDelete(customer.id)}
                          className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="حذف"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="p-20 text-center text-slate-400">
                    لا يوجد عملاء
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- النوافذ المنبثقة (Modals) خارج الجدول --- */}

      {/* 1. مودال كشف الحساب */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50 rounded-t-2xl">
              <h3 className="font-bold text-lg text-slate-800">
                كشف حساب: {viewingCustomer?.name}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-red-500 transition-colors text-2xl"
              >
                ✕
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              {loadingHistory ? (
                <div className="text-center py-12">جاري تحميل السجل...</div>
              ) : (
                <table className="w-full text-center border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="p-2 border">التاريخ</th>
                      <th className="p-2 border">النوع</th>
                      <th className="p-2 border">البيان</th>
                      <th className="p-2 border">القيمة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customerHistory.map((item, idx) => (
                      <tr key={idx} className="border-b hover:bg-slate-50">
                        <td className="p-3 text-xs">
                          {new Date(item.created_at).toLocaleDateString(
                            "ar-EG",
                            { calendar: "gregory" }
                          )}
                        </td>
                        <td className="p-3 font-bold">{item.displayType}</td>
                        <td className="p-3 text-slate-500">
                          {item.description}
                        </td>
                        <td
                          className={`p-3 font-bold ${
                            item.transactionType === "دين"
                              ? "text-red-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {item.amount.toLocaleString("ar-EG")} ج.م
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. مودال إضافة معاملة */}
      {showPaymentForm && selectedCustomer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b flex items-center justify-between">
              <h3 className="font-bold text-slate-800">
                إضافة معاملة - {selectedCustomer.name}
              </h3>
              <button
                onClick={() => setShowPaymentForm(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handlePayment} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  نوع المعاملة
                </label>
                <select
                  value={paymentData.type}
                  onChange={(e) =>
                    setPaymentData({
                      ...paymentData,
                      type: e.target.value as any,
                    })
                  }
                  className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="دين">مديونية (فاتورة/دين جديد)</option>
                  <option value="سداد">سداد (استلام مبلغ)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">المبلغ</label>
                <input
                  type="number"
                  required
                  value={paymentData.amount}
                  onChange={(e) =>
                    setPaymentData({ ...paymentData, amount: e.target.value })
                  }
                  className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">الوصف</label>
                <textarea
                  required
                  rows={3}
                  value={paymentData.description}
                  onChange={(e) =>
                    setPaymentData({
                      ...paymentData,
                      description: e.target.value,
                    })
                  }
                  className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                ></textarea>
              </div>
              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  إضافة
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaymentForm(false)}
                  className="flex-1 bg-gray-100 py-2 rounded-lg"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
