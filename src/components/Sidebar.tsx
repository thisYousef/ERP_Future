import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  FileText,
  Users,
  Truck,
  BarChart3,
  Menu,
  X,
  Store,
  Wallet,
  DownloadCloud,
  LogOut,
  History,
} from "lucide-react";
import * as XLSX from "xlsx";
import Swal from "sweetalert2";
import { supabase } from "../utils/supabase/info";
import { erp } from "../utils/erp";
import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";

export function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const menuItems = [
    { id: "dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
    { id: "products", label: "المنتجات", icon: Package },
    { id: "sales", label: "المبيعات", icon: ShoppingCart },
    { id: "invoices", label: "الفواتير", icon: FileText },
    { id: "serial-history", label: "السيريالات والضمان", icon: History },
    { id: "customers", label: "العملاء", icon: Users },
    { id: "suppliers", label: "الموردين", icon: Truck },
    { id: "expenses", label: "المصروفات", icon: BarChart3 },
    { id: "purchases", label: "المشتريات", icon: Truck },
    { id: "supplier-payments", label: "سداد الموردين", icon: Wallet },
    { id: "supplier-ledger", label: "كشف حساب المورد", icon: FileText },
  ];
  const handleBackup = async () => {
    const result = await Swal.fire({
      title: "نسخة احتياطية",
      text: "هل تريد تحميل نسخة Excel شاملة لبيانات المحل؟",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "نعم، تحميل الآن",
      cancelButtonText: "إلغاء",
    });

    if (result.isConfirmed) {
      try {
        Swal.fire({
          title: "جاري التحضير...",
          didOpen: () => Swal.showLoading(),
        });

        // جلب البيانات من كافة الجداول
        const backup = await erp({ action: "backup" });
        const tables: Record<string, any[]> = { products: backup.products, invoices: backup.invoices, serials: backup.serials, serial_history: backup.serial_history };
        for (const record of backup.records) {
          (tables[record.tableName] ??= []).push(record.data);
        }
        const wb = XLSX.utils.book_new();

        for (const [table, rows] of Object.entries(tables)) {
          const data = rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value !== null && typeof value === "object" ? JSON.stringify(value) : value])));
          if (data && data.length > 0) {
            const ws = XLSX.utils.json_to_sheet(data);
            XLSX.utils.book_append_sheet(wb, ws, table.replace("_", ""));
          }
        }

        // حفظ الملف
        const fileName = `Backup_${
          new Date().toISOString().split("T")[0]
        }.xlsx`;
        XLSX.writeFile(wb, fileName);

        Swal.fire("تم بنجاح", "تم حفظ النسخة الاحتياطية على جهازك", "success");
      } catch (error: any) {
        Swal.fire("خطأ", "فشل استخراج البيانات: " + error.message, "error");
      }
    }
  };
  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="lg:hidden fixed top-4 right-4 z-50 p-3 bg-white rounded-xl shadow-lg no-print hover:shadow-xl transition-all"
      >
        {isOpen ? (
          <X className="w-5 h-5 text-slate-700" />
        ) : (
          <Menu className="w-5 h-5 text-slate-700" />
        )}
      </button>

      {/* Overlay */}
      {isOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-30 no-print"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static inset-y-0 right-0 z-40
          w-72 bg-white
          shadow-2xl
          transform transition-all duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"}
          no-print
          border-l border-slate-200
        `}
      >
        <div className="h-full flex flex-col">
          {/* Logo */}
          <div className="p-6 border-b border-slate-200">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
                <Store className="w-7 h-7 text-white" strokeWidth={2.5} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  إدارة المخازن
                </h2>
                <p className="text-xs text-slate-500">إدارة احترافية</p>
              </div>
            </div>
          </div>

          {/* Menu */}
          <nav className="flex-1 overflow-y-auto">
            <ul className="justify-center flex flex-wrap">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === `/${item.id}`;
                return (
                  <li key={item.id} className="w-64">
                    <button
                      onClick={() => {
                        navigate(`/${item.id}`);
                        setIsOpen(false);
                      }}
                      className={`
                        w-full flex items-center gap-3 rounded-xl
                        transition-all duration-200
                        group relative h-12 p-5
                        ${
                          isActive
                            ? "bg-blue-600 text-white shadow-lg shadow-cyan-500/30"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }
                      `}
                    >
                      <Icon
                        className={`w-5 h-5 transition-transform ${
                          isActive ? "scale-110" : "group-hover:scale-110"
                        }`}
                        strokeWidth={2.5}
                      />
                      <span className="font-semibold">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-auto pt-4 border-t border-slate-100">
              <button
                onClick={handleBackup}
                className="w-full flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-all duration-200"
              >
                <DownloadCloud size={20} />
                <span className="font-medium">نسخة احتياطية</span>
              </button>
            </div>
          </nav>
          <div className="mt-auto pt-10 px-4 mb-6">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 rounded-2xl transition-all duration-200 group"
            >
              <div className="p-2 bg-red-100/50 rounded-lg group-hover:bg-red-100 transition-colors">
                <LogOut size={20} />
              </div>
              <span className="font-bold text-sm">تسجيل الخروج</span>
            </button>
          </div>
          {/* Footer */}
          <footer className="p-4 border-t border-slate-200">
            <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl p-4 text-center border border-slate-200">
              <p className="text-xs text-slate-700 font-semibold">
                © 2026 جميع الحقوق محفوظة
              </p>
              <p className="text-xs text-slate-500 mt-1">الإصدار 1.0.0</p>
            </div>
          </footer>
        </div>
      </aside>
    </>
  );
}
