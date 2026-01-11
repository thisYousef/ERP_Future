import { ArrowDownRight, ArrowUpRight, LucideIcon } from "lucide-react";

interface DashboardCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color: "blue" | "green" | "orange" | "red" | "purple" | "cyan";
  percentage?: string;
  trend?: "up" | "down";
}

const colorClasses = {
  blue: {
    bg: "from-blue-500 to-blue-600",
    shadow: "shadow-blue-500/20",
    iconBg: "bg-blue-50",
    iconColor: "text-blue-600",
    textColor: "text-blue-600",
  },
  green: {
    bg: "from-emerald-500 to-green-600",
    shadow: "shadow-emerald-500/20",
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    textColor: "text-emerald-600",
  },
  orange: {
    bg: "from-orange-500 to-amber-600",
    shadow: "shadow-orange-500/20",
    iconBg: "bg-orange-50",
    iconColor: "text-orange-600",
    textColor: "text-orange-600",
  },
  red: {
    bg: "from-red-500 to-rose-600",
    shadow: "shadow-red-500/20",
    iconBg: "bg-red-50",
    iconColor: "text-red-600",
    textColor: "text-red-600",
  },
  purple: {
    bg: "from-purple-500 to-violet-600",
    shadow: "shadow-purple-500/20",
    iconBg: "bg-purple-50",
    iconColor: "text-purple-600",
    textColor: "text-purple-600",
  },
  cyan: {
    bg: "from-cyan-500 to-blue-600",
    shadow: "shadow-cyan-500/20",
    iconBg: "bg-cyan-50",
    iconColor: "text-cyan-600",
    textColor: "text-cyan-600",
  },
  emerlad: {
    bg: "from-emerald-500 to-emerald-600",
    shadow: "shadow-emerald-500/20",
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    textColor: "text-emerald-600",
  },
};

export function DashboardCard({
  title,
  value,
  icon: Icon,
  color,
  percentage,
  trend,
}: DashboardCardProps) {
  const colors = colorClasses[color];

  return (
    <div className="bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 p-6 border border-slate-100 animate-scale-in group">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-slate-500 font-medium mb-2">{title}</p>
          <p className="text-3xl font-bold text-slate-900 mb-1">{value}</p>
        </div>
        <div
          className={`${colors.iconBg} p-3 rounded-xl transition-transform group-hover:scale-110 group-hover:rotate-3`}
        >
          <Icon className={`w-6 h-6 ${colors.iconColor}`} strokeWidth={2.5} />
        </div>
      </div>
      <div>
        {percentage && (
          <div
            className={`flex items-center gap-1 text-sm font-bold px-2 py-1 rounded-lg ${
              trend === "up" ? "text-emerald-600 " : "text-red-600"
            }`}
          >
            {trend === "up" ? (
              <ArrowUpRight size={16} />
            ) : (
              <ArrowDownRight size={16} />
            )}
            {percentage}%
          </div>
        )}
      </div>
      <div className="mt-4 pt-4 border-t border-slate-100">
        <div
          className={`h-2 bg-gradient-to-r ${colors.bg} rounded-full ${colors.shadow} shadow-lg`}
        ></div>
      </div>
    </div>
  );
}
