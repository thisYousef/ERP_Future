import { useState } from "react";
import { supabase } from "@/utils/supabase/info";
import { useNavigate } from "react-router-dom";
import { Lock, Mail, Loader2, LayoutDashboard } from "lucide-react";
import Swal from "sweetalert2";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      // نجاح تسجيل الدخول
      navigate("/dashboard");
    } catch (error: any) {
      Swal.fire({
        icon: "error",
        title: "خطأ في الدخول",
        text: "تأكد من البريد الإلكتروني وكلمة المرور",
        confirmButtonText: "حاول مرة أخرى",
        confirmButtonColor: "#4f46e5",
      });
    } finally {
      setLoading(false);
    }
  };
  const handleForgotPassword = async () => {
    const { value: email } = await Swal.fire({
      title: "استعادة كلمة المرور",
      input: "email",
      inputLabel: "أدخل بريدك الإلكتروني المسجل",
      inputPlaceholder: "example@domain.com",
      confirmButtonText: "إرسال رابط التعيين",
      confirmButtonColor: "#2563eb",
      cancelButtonText: "إلغاء",
      showCancelButton: true,
      inputValidator: (value) => {
        if (!value) return "يرجى إدخال البريد الإلكتروني!";
      },
    });

    if (email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        Swal.fire("خطأ", error.message, "error");
      } else {
        Swal.fire(
          "تم الإرسال",
          "يرجى مراجعة بريدك الإلكتروني للحصول على رابط إعادة التعيين",
          "success"
        );
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden">
        {/* الجزء العلوي - الهوية */}
        <div className="bg-blue-600 p-8 text-center text-white">
          <div className="inline-flex p-3 bg-white/20 rounded-2xl mb-4 backdrop-blur-sm">
            <LayoutDashboard size={32} />
          </div>
          <h1 className="text-2xl font-black mb-1">نظام الإدارة المالية</h1>
          <p className="text-blue-100 text-sm">سجل الدخول لإدارة متجرك</p>
        </div>

        {/* نموذج الدخول */}
        <form onSubmit={handleLogin} className="p-8 space-y-6">
          <div className="space-y-4">
            {/* البريد الإلكتروني */}
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 block pr-1">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={18}
                />
                <input
                  type="email"
                  required
                  placeholder="admin@example.com"
                  className="w-full pr-10 pl-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-right"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            {/* كلمة المرور */}
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 block pr-1">
                كلمة المرور
              </label>
              <div className="relative">
                <Lock
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={18}
                />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  className="w-full pr-10 pl-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-right"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-[10px] font-bold text-blue-600 hover:text-blue-800 transition-colors"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                جاري التحقق...
              </>
            ) : (
              "تسجيل الدخول"
            )}
          </button>

          <p className="text-center text-slate-400 text-xs mt-8">
            جميع الحقوق محفوظة &copy; {new Date().getFullYear()} نظام المخازن
          </p>
        </form>
      </div>
    </div>
  );
}
