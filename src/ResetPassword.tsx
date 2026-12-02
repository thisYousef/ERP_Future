import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound, Loader2 } from "lucide-react";
import Swal from "sweetalert2";
import { supabase } from "@/utils/supabase/info";

// Landing page for the password-recovery link sent from the login screen.
export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setHasSession(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setHasSession(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 6) return Swal.fire("تنبيه", "كلمة المرور يجب ألا تقل عن 6 أحرف", "warning");
    if (password !== confirm) return Swal.fire("تنبيه", "كلمتا المرور غير متطابقتين", "warning");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return Swal.fire("خطأ", error.message, "error");
    await Swal.fire("تم", "تم تغيير كلمة المرور بنجاح", "success");
    navigate("/dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" dir="rtl">
      <form onSubmit={submit} className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-100 p-8 space-y-5">
        <div className="flex items-center gap-3 text-blue-600"><KeyRound size={28} /><h1 className="text-2xl font-bold text-slate-900">تعيين كلمة مرور جديدة</h1></div>
        {hasSession === false && <p role="alert" className="bg-amber-50 text-amber-900 rounded-xl p-4 text-sm">رابط الاستعادة غير صالح أو منتهي. اطلب رابطاً جديداً من صفحة تسجيل الدخول.</p>}
        <label className="block space-y-2"><span className="text-sm font-bold text-slate-700">كلمة المرور الجديدة</span>
          <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500" /></label>
        <label className="block space-y-2"><span className="text-sm font-bold text-slate-700">تأكيد كلمة المرور</span>
          <input type="password" required minLength={6} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500" /></label>
        <button type="submit" disabled={loading || !hasSession} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
          {loading ? <><Loader2 className="animate-spin" size={20} /> جاري الحفظ...</> : "حفظ كلمة المرور"}
        </button>
        <button type="button" onClick={() => navigate("/login")} className="w-full text-sm text-blue-600">العودة لتسجيل الدخول</button>
      </form>
    </div>
  );
}
