import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { Dashboard } from "./components/Dashboard";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Login from "./Login";
import ResetPassword from "./ResetPassword";
import { DatabaseSetup } from "./components/DatabaseSetup";
import { SerialHistory } from "./components/SerialHistory";

const Products = lazy(() =>
  import("./components/Products").then((module) => ({
    default: module.Products,
  }))
);
const Sales = lazy(() =>
  import("./components/Sales").then((module) => ({ default: module.Sales }))
);
const Invoices = lazy(() =>
  import("./components/Invoices").then((module) => ({
    default: module.Invoices,
  }))
);

const Customers = lazy(() =>
  import("./components/Customers").then((module) => ({
    default: module.Customers,
  }))
);

const Suppliers = lazy(() =>
  import("./components/Suppliers").then((module) => ({
    default: module.Suppliers,
  }))
);
const Expenses = lazy(() =>
  import("./components/Expenses").then((module) => ({
    default: module.Expenses,
  }))
);
const Purchases = lazy(() =>
  import("./components/Purchases").then((module) => ({
    default: module.Purchases,
  }))
);
const SupplierPayments = lazy(() =>
  import("./components/SupplierPayments").then((module) => ({
    default: module.SupplierPayments,
  }))
);
const SupplierLedger = lazy(() =>
  import("./components/SupplierLedger").then((module) => ({
    default: module.SupplierLedger,
  }))
);

export default function App() {
  return (
    <Routes>
      {/* المسار العام: صفحة تسجيل الدخول */}
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* جميع المسارات التالية محمية وتتشارك في الـ Sidebar */}
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <DatabaseSetup>
            <div className="min-h-screen flex">
              {/* السيناريو هنا: الـ Sidebar لن يظهر إلا إذا تخطى المستخدم حماية الـ Auth */}
              <Sidebar />

              <main className="flex-1 min-h-screen bg-slate-50">
                <div className="p-6 lg:p-8 max-w-[1800px] mx-auto">
                  <Suspense fallback={<p role="status" className="text-slate-500 p-6" dir="rtl">جاري التحميل...</p>}>
                  <Routes>
                    <Route
                      path="/"
                      element={<Navigate to="/dashboard" replace />}
                    />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/products" element={<Products />} />
                    <Route path="/sales" element={<Sales />} />
                    <Route path="/invoices" element={<Invoices />} />
                    <Route path="/serial-history" element={<SerialHistory />} />
                    <Route path="/customers" element={<Customers />} />
                    <Route path="/suppliers" element={<Suppliers />} />
                    <Route path="/expenses" element={<Expenses />} />
                    <Route path="/purchases" element={<Purchases />} />
                    <Route
                      path="/supplier-payments"
                      element={<SupplierPayments />}
                    />
                    <Route
                      path="/supplier-ledger"
                      element={<SupplierLedger />}
                    />
                  </Routes>
                  </Suspense>
                </div>
              </main>
            </div>
            </DatabaseSetup>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
