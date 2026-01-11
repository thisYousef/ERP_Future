import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase/info";
import { Truck, Plus, Phone, Building2, Trash2 } from "lucide-react";
import Swal from "sweetalert2";

export function Marchents() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    company: "",
  });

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("suppliers_").insert([formData]);
    if (!error) {
      Swal.fire("تم!", "تمت إضافة المورد", "success");
      setFormData({ name: "", phone: "", company: "" });
      setShowForm(false);
      fetchSuppliers();
    }
  };

  return (
    <div className="p-6 space-y-6 rtl text-right">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Truck className="text-indigo-600" /> إدارة الموردين
        </h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <Plus size={18} /> إضافة مورد جديد
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white p-6 rounded-xl border grid grid-cols-1 md:grid-cols-3 gap-4 shadow-sm"
        >
          <input
            placeholder="اسم المورد"
            className="p-2 border rounded-lg"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <input
            placeholder="رقم الهاتف"
            className="p-2 border rounded-lg"
            value={formData.phone}
            onChange={(e) =>
              setFormData({ ...formData, phone: e.target.value })
            }
          />
          <input
            placeholder="الشركة"
            className="p-2 border rounded-lg"
            value={formData.company}
            onChange={(e) =>
              setFormData({ ...formData, company: e.target.value })
            }
          />
          <button className="bg-indigo-600 text-white p-2 rounded-lg md:col-span-3">
            حفظ المورد
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {suppliers.map((sup) => (
          <div
            key={sup.id}
            className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3"
          >
            <div className="flex justify-between">
              <h3 className="font-bold text-lg">{sup.name}</h3>
              <Building2 className="text-slate-400 size={18}" />
            </div>
            <p className="text-sm text-slate-500 flex items-center gap-2">
              <Phone size={14} /> {sup.phone}
            </p>
            <div className="pt-3 border-t flex justify-between items-center">
              <span className="text-sm text-slate-600">الرصيد المستحق:</span>
              <span className="font-bold text-red-600">
                {sup.balance.toLocaleString()} ج.م
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
