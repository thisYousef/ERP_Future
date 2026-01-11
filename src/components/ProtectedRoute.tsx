import { useEffect, useState } from "react";
import { supabase } from "@/utils/supabase/info";
import { useNavigate } from "react-router-dom";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        navigate("/login");
      } else {
        setAuthenticated(true);
      }
      setLoading(false);
    };

    checkAuth();

    // الاستماع لأي تغيير في حالة الجلسة (تسجيل خروج مفاجئ مثلاً)
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "SIGNED_OUT") {
          navigate("/login");
        }
      }
    );

    return () => authListener.subscription.unsubscribe();
  }, [navigate]);

  if (loading) return <div>جاري التحقق من الصلاحيات...</div>;

  return authenticated ? <>{children}</> : null;
}
