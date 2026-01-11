import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { supabase } from "@/utils/supabase/info";
import { useEffect, useState } from "react";
import { TrendingUp } from "lucide-react";

export function SalesChart() {
  const [chartData, setChartData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      const [salesRes, expensesRes] = await Promise.all([
        supabase.from("sales_").select("total, profit, created_at"),
        supabase.from("expenses_").select("amount, created_at"),
      ]);

      if (salesRes.error || expensesRes.error)
        throw salesRes.error || expensesRes.error;

      const monthNames = [
        "يناير",
        "فبراير",
        "مارس",
        "أبريل",
        "مايو",
        "يونيو",
        "يوليو",
        "أغسطس",
        "سبتمبر",
        "أكتوبر",
        "نوفمبر",
        "ديسمبر",
      ];

      // --- الخطوة السحرية: ترتيب الشهور ليكون الشهر الحالي في النهاية (اليمين) ---
      const currentMonthIndex = new Date().getMonth(); // 0 لـ يناير، 1 لـ فبراير...

      // نقوم بقص الشهور التي لم تأتِ بعد ونضعها في البداية، والشهور التي مرت (بما فيها الحالي) في النهاية
      const rotatedMonths = [
        ...monthNames.slice(currentMonthIndex + 1), // الشهور المتبقية من العام الماضي/القادمة
        ...monthNames.slice(0, currentMonthIndex + 1), // الشهور التي بدأت من يناير وصولاً للشهر الحالي
      ];

      // خريطة لتخزين القيم
      const monthlyMap: {
        [key: string]: { sales: number; expenses: number; profit: number };
      } = {};
      monthNames.forEach(
        (m) => (monthlyMap[m] = { sales: 0, expenses: 0, profit: 0 })
      );

      // تجميع البيانات (نفس منطقك السابق)
      salesRes.data?.forEach((sale) => {
        const month = monthNames[new Date(sale.created_at).getMonth()];
        monthlyMap[month].sales += Number(sale.total) || 0;
        monthlyMap[month].profit += Number(sale.profit) || 0;
      });

      expensesRes.data?.forEach((exp) => {
        const month = monthNames[new Date(exp.created_at).getMonth()];
        monthlyMap[month].expenses += Number(exp.amount) || 0;
      });

      // --- الخطوة المهمة: بناء المصفوفة النهائية بناءً على الترتيب المدور ---
      const finalData = rotatedMonths.map((month) => ({
        month,
        ...monthlyMap[month],
      }));

      setChartData(finalData);
    } catch (error) {
      console.error("خطأ:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading)
    return (
      <div className="h-[400px] flex items-center justify-center text-slate-400">
        جاري تحليل البيانات المالية...
      </div>
    );

  return (
    <Card className="col-span-full bg-white border border-slate-100 shadow-sm overflow-hidden">
      <CardHeader className="border-b border-slate-50 p-6 bg-slate-50/30">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl shadow-sm">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              التحليل المالي الشهري
            </h3>
            <p className="text-xs text-slate-500">
              مقارنة المبيعات والمصاريف وأرباح البيع
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        <div className="h-[350px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                {/* تدرج المبيعات - أزرق */}
                <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
                {/* تدرج المصاريف - أحمر */}
                <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
                {/* تدرج الأرباح - أخضر */}
                <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.1} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#f1f5f9"
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 11 }}
                tickFormatter={(value) =>
                  value >= 1000 ? `${value / 1000}k` : value
                }
              />

              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "none",
                  boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)",
                  direction: "rtl",
                  textAlign: "right",
                }}
                formatter={(value: number) => [`${value.toLocaleString()} ج.م`]}
              />
              <Legend verticalAlign="top" height={36} iconType="circle" />

              {/* خط المبيعات */}
              <Area
                name="المبيعات"
                type="monotone"
                dataKey="sales"
                stroke="#4f46e5"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#colorSales)"
              />

              {/* خط المصاريف */}
              <Area
                name="المصاريف"
                type="monotone"
                dataKey="expenses"
                stroke="#ef4444"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#colorExpenses)"
              />

              {/* خط الأرباح */}
              <Area
                name="أرباح البيع"
                type="monotone"
                dataKey="profit"
                stroke="#10b981"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#colorProfit)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
