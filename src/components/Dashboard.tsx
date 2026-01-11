import { useEffect, useState } from "react";
import {
  DollarSign,
  FileText,
  Calendar,
  Wallet,
  BarChart3,
  ShoppingBag,
} from "lucide-react";
import { DashboardCard } from "./DashboardCard";
import { supabase } from "../utils/supabase/info";
import { Card, CardHeader, CardContent } from "./ui/card";
import { SalesChart } from "./SalesChart";

interface DashboardData {
  totalSales: number;
  totalInvoices: number;
  salesToday: number;
  lowStock: number;
  totalExpenses: number;
  totalProfit: number;
  totalDebtToSuppliers: number;
  monthlyData: Array<{ month: string; sales: number }>;
  recentSales: Array<any>;
  capitalCost: number;
  capitalSales: number;
  salesPercentage: string;
  salesTrend: "up" | "down";
  // expectedProfit: number;
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<any[]>([]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // 1. جلب المبيعات
      const { data: sales, error: salesError } = await supabase
        .from("sales_")
        .select("*")
        .order("created_at", { ascending: false });

      // 2. جلب المصروفات
      const { data: expenses, error: expError } = await supabase
        .from("expenses_")
        .select("amount");

      // 3. جلب المنتجات
      const { data: products } = await supabase
        .from("products_")
        .select("quantity, cost, price");
      setProducts(products || []);

      // 4. جلب الموردين لحساب المديونية
      const { data: sups } = await supabase
        .from("suppliers_")
        .select("balance");
      const totalDebtToSuppliers =
        sups?.reduce((sum, s) => sum + (Number(s.balance) || 0), 0) || 0;
      if (salesError || expError) throw salesError || expError;

      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split("T")[0];

      // حساب مبيعات اليوم ومبيعات الأمس
      let salesToday = 0;
      let salesYesterday = 0;

      sales?.forEach((s) => {
        const sTotal = Number(s.total || 0);
        if (s.created_at.startsWith(todayStr)) {
          salesToday += sTotal;
        } else if (s.created_at.startsWith(yesterdayStr)) {
          salesYesterday += sTotal;
        }
      });

      // حساب النسبة المئوية للمبيعات
      let salesPercentage = "0";
      let salesTrend: "up" | "down" = "up";

      if (salesYesterday > 0) {
        const diff = ((salesToday - salesYesterday) / salesYesterday) * 100;
        salesPercentage = Math.abs(diff).toFixed(1);
        salesTrend = diff >= 0 ? "up" : "down";
      } else if (salesToday > 0) {
        salesPercentage = "100"; // لو مفيش مبيعات أمس وفي مبيعات النهاردة يبقى زيادة 100%
        salesTrend = "up";
      }

      // --- حساب إحصائيات المبيعات أولاً (هنا يتم تعريف stats) ---
      const statsResults = sales?.reduce(
        (acc, s) => {
          const sTotal = Number(s.total || 0);
          const sProfit = Number(s.profit || 0);

          acc.totalSales += sTotal;
          acc.totalSalesProfit += sProfit; // ربح المبيعات فقط قبل خصم المصاريف

          if (s.created_at.startsWith(todayStr)) {
            acc.salesToday += sTotal;
          }
          return acc;
        },
        { totalSales: 0, totalSalesProfit: 0, salesToday: 0 }
      ) || { totalSales: 0, totalSalesProfit: 0, salesToday: 0 };

      // --- حساب إجمالي المصروفات ---
      const totalExpenses =
        expenses?.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) || 0;

      // --- حساب الربح الحقيقي (الصافي) ---
      const netProfit = statsResults.totalSalesProfit - totalExpenses;

      // تجهيز بيانات الرسم البياني (مثال مبسط)
      const monthlyData = [
        { month: "الشهر الحالي", sales: statsResults.totalSales },
      ];
      const cCost =
        products?.reduce(
          (sum, p) => sum + Number(p.cost || 0) * Number(p.quantity || 0),
          0
        ) || 0;
      const cSales =
        products?.reduce(
          (sum, p) => sum + Number(p.price || 0) * Number(p.quantity || 0),
          0
        ) || 0;
      // 4. تحديث الحالة بجميع البيانات المعرفة
      setData({
        totalSales: statsResults.totalSales,
        totalProfit: netProfit, // الربح الصافي بعد المصاريف
        totalDebtToSuppliers,
        capitalCost: cCost,
        capitalSales: cSales,
        // expectedProfit: cSales - cCost, // ربحية المخزون الحالية
        salesToday: statsResults.salesToday,
        totalExpenses: totalExpenses,
        totalInvoices: sales?.length || 0,
        lowStock: products?.filter((p) => (p.quantity || 0) < 10).length || 0,
        recentSales: sales?.slice(0, 5) || [],
        monthlyData: monthlyData,
        salesPercentage,
        salesTrend,
      });
    } catch (error: any) {
      console.error("Error fetching dashboard:", error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-600"></div>
          <p className="text-slate-500 font-medium">جاري تحديث البيانات...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-1">
            لوحة التحكم
          </h1>
          <p className="text-slate-500 text-sm">
            مرحباً بك في نظام إدارة المتجر
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm bg-slate-50 px-4 py-2 rounded-lg border border-slate-200">
          <Calendar className="w-4 h-4 text-cyan-600" />
          <span className="font-bold text-slate-700">
            {new Date().toLocaleDateString("ar-EG", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </span>
        </div>
      </div>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <DashboardCard
          title="إجمالي المبيعات"
          value={`${(data?.salesToday || 0).toLocaleString("ar-EG")} ج.م`}
          icon={ShoppingBag}
          color="blue"
          percentage={data?.salesPercentage}
          trend={data?.salesTrend}
        />
        <DashboardCard
          title="صافي الربح"
          value={`${(data?.totalProfit || 0).toLocaleString("ar-EG")} ج.م`}
          icon={DollarSign}
          color="green"
          // description="بعد خصم المصاريف"
        />
        <DashboardCard
          title="رأس المال المتوفر"
          value={`${(data?.capitalCost || 0).toLocaleString("ar-EG")} ج.م`}
          icon={Wallet}
          color="blue"
        />
        <DashboardCard
          title="القيمة السوقية للمخزون"
          value={`${(data?.capitalSales || 0).toLocaleString("ar-EG")} ج.م`}
          icon={BarChart3}
          color="blue"
        />
      </div>
      {/* Sales Analysis Chart */}
      <SalesChart />

      {/* Recent Sales Table */}
      <Card className="bg-white border border-slate-100 shadow-sm">
        <CardHeader className="border-b border-slate-50 p-6 flex flex-row items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">أحدث العمليات</h3>
          <FileText className="w-5 h-5 text-slate-400" />
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="text-right p-4 text-slate-600 font-bold">
                    رقم الفاتورة
                  </th>
                  <th className="text-right p-4 text-slate-600 font-bold">
                    العميل
                  </th>
                  <th className="text-right p-4 text-slate-600 font-bold">
                    الإجمالي
                  </th>
                  <th className="text-right p-4 text-slate-600 font-bold">
                    التاريخ
                  </th>
                </tr>
              </thead>
              <tbody>
                {data?.recentSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="p-4 font-bold text-cyan-700">
                      #{sale.invoice_number}
                    </td>
                    <td className="p-4 font-medium text-slate-700">
                      {sale.customer_name || "عميل نقدي"}
                    </td>
                    <td className="p-4 font-bold text-slate-900">
                      {(sale.total || 0).toLocaleString("ar-EG")} ج.م
                    </td>
                    <td className="p-4 text-slate-500">
                      {new Date(sale.created_at).toLocaleDateString("ar-EG")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
