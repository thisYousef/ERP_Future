import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase/info";
import {
  Truck,
  Phone,
  Building2,
  Trash2,
  UserPlus,
  Search,
  X,
} from "lucide-react";
import Swal from "sweetalert2";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";

export function Suppliers() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    company: "",
  });

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const fetchSuppliers = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("suppliers_")
      .select("*")
      .order("name");
    setSuppliers(data || []);
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("suppliers_").insert([formData]);
    if (!error) {
      Swal.fire({
        icon: "success",
        title: "تمت الإضافة",
        showConfirmButton: false,
        timer: 1500,
      });
      setFormData({ name: "", phone: "", company: "" });
      setShowForm(false);
      fetchSuppliers();
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const result = await Swal.fire({
      title: `حذف المورد: ${name}`,
      text: "هل أنت متأكد؟ سيتم حذف بيانات المورد فقط، ولن تتأثر المنتجات أو سجلات المشتريات السابقة.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#64748b",
      confirmButtonText: "نعم، احذف المورد",
      cancelButtonText: "إلغاء",
    });

    if (result.isConfirmed) {
      try {
        const { error } = await supabase
          .from("suppliers_")
          .delete()
          .eq("id", id);
        if (error) throw error;

        Swal.fire("تم!", "تم حذف المورد بنجاح.", "success");
        fetchSuppliers();
      } catch (error: any) {
        Swal.fire(
          "خطأ",
          "لا يمكن حذف المورد لوجود سجلات مالية نشطة مرتبطة به حالياً.",
          "error"
        );
      }
    }
  };

  const filteredSuppliers = suppliers.filter(
    (s) => s.name.includes(searchTerm) || s.company?.includes(searchTerm)
  );

  return (
    <div className="p-6 space-y-6 rtl text-right bg-slate-50 min-h-screen">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
        <h1 className="text-2xl font-bold flex items-center gap-2 text-blue-900">
          <Truck className="text-blue-600" /> إدارة الموردين
        </h1>

        <div className="flex w-full md:w-auto gap-2">
          <div className="relative flex-1 md:w-64">
            <Search
              className="absolute right-3 top-2.5 text-slate-400"
              size={18}
            />
            <input
              type="text"
              placeholder="ابحث عن مورد أو شركة..."
              className="w-full pr-10 pl-4 py-2 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50 text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all ${
              showForm
                ? "bg-red-100 text-red-600"
                : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
          >
            {showForm ? <X size={20} /> : <UserPlus size={20} />}
            <span className="hidden md:inline">
              {showForm ? "إلغاء" : "مورد جديد"}
            </span>
          </button>
        </div>
      </div>

      {/* New Supplier Form - Modal Style */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white w-full max-w-2xl p-8 rounded-[2rem] shadow-2xl border border-blue-50 animate-in zoom-in duration-300"
          >
            <div className="flex justify-between items-center mb-6 border-b pb-4">
              <h3 className="text-xl font-black text-blue-900">
                تسجيل مورد جديد
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-red-500"
              >
                <X size={24} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 pr-1">
                  اسم المورد *
                </label>
                <input
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 pr-1">
                  الشركة
                </label>
                <input
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all"
                  value={formData.company}
                  onChange={(e) =>
                    setFormData({ ...formData, company: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-bold text-slate-700 pr-1">
                  رقم الهاتف
                </label>
                <input
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black hover:bg-blue-700 shadow-xl shadow-blue-100 transition-all active:scale-[0.98]">
                حفظ المورد في النظام
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-8 bg-slate-100 text-slate-500 font-bold py-4 rounded-2xl hover:bg-slate-200 transition-all"
              >
                تراجع
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Suppliers Table */}
      <div className="bg-white rounded-3xl shadow-xl shadow-blue-100/20 border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <tr>
                <TableHead>اسم المورد / الشركة</TableHead>
                <TableHead>رقم التواصل</TableHead>
                <TableHead>المديونية المستحقة</TableHead>
                <TableHead>الإجراءات</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {filteredSuppliers.map((sup) => (
                <TableRow
                  key={sup.id}
                  className="hover:bg-blue-50/30 transition-colors group"
                >
                  <TableCell className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-50 text-blue-600 rounded-xl group-hover:bg-white transition-colors">
                        <Building2 size={20} />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-800">{sup.name}</h3>
                        <p className="text-xs text-slate-400">
                          {sup.company || "بدون شركة"}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="p-4">
                    <div className="flex items-center gap-2 text-slate-600">
                      <Phone size={14} className="text-blue-400" />
                      <span className="text-sm font-medium">
                        {sup.phone || "---"}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell className="p-4">
                    <span
                      className={`inline-flex px-3 py-1 rounded-full font-black text-xs border ${
                        sup.balance > 0
                          ? "bg-red-50 text-red-600 border-red-100"
                          : "bg-emerald-50 text-emerald-600 border-emerald-100"
                      }`}
                    >
                      {sup.balance.toLocaleString()} ج.م
                    </span>
                  </TableCell>

                  <TableCell className="p-4">
                    <div className="flex items-center justify-center">
                      <button
                        onClick={() => handleDelete(sup.id, sup.name)}
                        className="p-2.5 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                        title="حذف المورد"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {filteredSuppliers.length === 0 && (
          <div className="text-center py-20">
            <Truck size={48} className="mx-auto text-slate-100 mb-4" />
            <p className="text-slate-400 font-medium">
              لا توجد بيانات موردين حالياً
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
