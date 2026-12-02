import { useEffect, useRef, useState } from "react";
import {
  Search,
  Printer,
  Eye,
  ShoppingBag,
  X,
  FileText,
  Trash2,
} from "lucide-react";
import Swal from "sweetalert2";
import { fetchAllRows } from "@/utils/supabase/info";
import { erp, printDocument } from "../utils/erp";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";

interface Sale {
  id: string;
  invoice_number: string;
  customer_name: string;
  total: number;
  items: Array<{
    productName: string;
    quantity: number;
    price: number;
    serialNumbers?: string[];
    returnedSerials?: string[];
    returnedQuantity?: number;
  }>;
  created_at: string;
}

export function Invoices() {
  const [invoices, setInvoices] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState<Sale | null>(null);
  const [returnInvoice, setReturnInvoice] = useState<Sale | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [returnStatus, setReturnStatus] = useState("in_stock");
  const [returning, setReturning] = useState(false);
  const returnRequest = useRef<Record<string, any> | null>(null);
  const [retryPending, setRetryPending] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    fetchInvoices();
  }, []);
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      // جلب الفواتير مباشرة من جدول sales وترتيبها من الأحدث للأقدم
      const data = await fetchAllRows<Sale>("sales_", "*", { orderColumn: "created_at", ascending: false });

      setInvoices(data || []);
    } catch (error: any) {
      console.error("Error fetching invoices:", error);
      Swal.fire("خطأ", "فشل جلب قائمة الفواتير: " + error.message, "error");
    } finally {
      setLoading(false);
    }
  };
  const handleDeleteInvoice = async (invoice: Sale) => {
    if (returning || retryPending) return;
    returnRequest.current = null;
    setReturnInvoice(invoice); setReturnReason(""); setReturnStatus("in_stock");
  };

  const confirmReturn = async () => {
    if (!returnInvoice || returning) return;
    setReturning(true);
    try {
      returnRequest.current ??= { action: "return", requestId: crypto.randomUUID(), invoiceId: returnInvoice.id, all: true, reason: returnReason, status: returnStatus };
      await erp(returnRequest.current);
      returnRequest.current = null; setRetryPending(false);
      setReturnInvoice(null); setSelectedInvoice(null);
      await fetchInvoices();
      Swal.fire("تم", "تم تسجيل المرتجع وتحديث المخزون والأرصدة مع الاحتفاظ بتاريخ الفاتورة", "success");
    } catch (error: any) {
      if (error.status >= 400 && error.status < 500) { returnRequest.current = null; setRetryPending(false); }
      else setRetryPending(true);
      Swal.fire("خطأ", error.message, "error");
    }
    finally { setReturning(false); }
  };

  const printInvoice = (invoice: Sale) => {
    const content = document.createElement("div");
    const heading = document.createElement("h1"); heading.textContent = "فاتورة مبيعات"; content.append(heading);
    for (const value of [invoice.invoice_number, invoice.customer_name || "عميل نقدي", new Date(invoice.created_at).toLocaleString("ar-EG")]) {
      const paragraph = document.createElement("p"); paragraph.textContent = value; content.append(paragraph);
    }
    const table = document.createElement("table");
    const header = table.insertRow();
    for (const label of ["المنتج", "السيريالات", "الكمية المتبقية", "السعر", "الإجمالي"]) { const cell = document.createElement("th"); cell.textContent = label; header.append(cell); }
    for (const item of invoice.items) {
      const row = table.insertRow();
      const remaining = item.quantity - (item.returnedQuantity || 0);
      for (const value of [item.productName, (item.serialNumbers || []).filter((number) => !(item.returnedSerials || []).includes(number)).join(" / "), String(remaining), String(item.price), String(item.price * remaining)]) row.insertCell().textContent = value;
    }
    content.append(table);
    const total = document.createElement("p"); total.textContent = "الإجمالي بعد الخصم والمرتجعات: " + invoice.total + " ج.م"; content.append(total);
    try { printDocument(invoice.invoice_number, content); } catch (error: any) { Swal.fire("خطأ", error.message, "error"); }
  };

  const filteredInvoices = invoices.filter(
    (invoice) =>
      (invoice.invoice_number || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      (invoice.customer_name || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        جاري التحميل...
      </div>
    );
  }
  const indexOfLastInvoice = currentPage * itemsPerPage;
  const indexOfFirstInvoice = indexOfLastInvoice - itemsPerPage;
  const currentInvoices = filteredInvoices.slice(
    indexOfFirstInvoice,
    indexOfLastInvoice
  );
  const totalPages = Math.ceil(filteredInvoices.length / itemsPerPage);

  return (
    <div className="space-y-6 p-6 bg-[#fafafa] min-h-screen rtl text-right">
      {returnInvoice && <div className="fixed inset-0 bg-slate-900/50 z-[60] grid place-items-center p-4"><section role="dialog" aria-modal="true" aria-label="مرتجع الفاتورة" className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4" dir="rtl">
        <h2 className="text-lg font-bold">تسجيل مرتجع كامل للفاتورة</h2><p dir="ltr" className="font-mono text-xs break-all">{returnInvoice.invoice_number}</p>
        <p className="text-sm text-slate-600">تُحفظ الفاتورة في الأرشيف وتُعدّل الأرصدة والتقارير. لمرتجع قطعة واحدة استخدم شاشة السيريالات والضمان.</p>
        {retryPending && <p className="text-sm text-amber-800">لم يصل التأكيد. أعد نفس الطلب دون تغيير البيانات.</p>}
        <label className="block space-y-2"><span>سبب المرتجع (إلزامي)</span><textarea disabled={returning || retryPending} value={returnReason} onChange={(event) => setReturnReason(event.target.value)} rows={3} maxLength={1000} className="w-full border rounded-lg p-3" /></label>
        <label className="block space-y-2"><span>حالة الأصناف</span><select disabled={returning || retryPending} value={returnStatus} onChange={(event) => setReturnStatus(event.target.value)} className="w-full border rounded-lg p-3"><option value="in_stock">في المخزون — قابلة للبيع</option><option value="returned">مرتجع قيد الفحص — دون زيادة المخزون المتاح</option></select></label>
        <div className="flex gap-3"><button disabled={returning || !returnReason.trim()} onClick={confirmReturn} className="bg-blue-600 text-white rounded-lg px-4 py-2 disabled:opacity-50">{returning ? "جاري تسجيل المرتجع..." : retryPending ? "إعادة تأكيد المرتجع" : "تأكيد المرتجع"}</button><button disabled={returning || retryPending} onClick={() => setReturnInvoice(null)} className="border rounded-lg px-4 py-2">إلغاء</button></div>
      </section></div>}
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
          <FileText className="h-8 w-8 text-primary" />
          الفواتير
        </h1>
        <p className="text-muted-foreground text-slate-500">
          عرض وإدارة جميع فواتير المبيعات المسجلة في النظام.
        </p>
      </div>

      {/* Search Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm transition-all focus-within:ring-1 focus-within:ring-slate-300">
        <div className="p-4 flex items-center gap-3">
          <div className="relative w-full max-w-md group">
            <input
              type="text"
              placeholder="البحث برقم الفاتورة أو اسم العميل..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 pr-10 pl-4 bg-white border border-slate-200 rounded-lg text-sm outline-none shadow-sm placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
            />
            <div className="absolute inset-y-0 left-2 flex items-center pointer-events-none">
              <kbd className="hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 font-mono text-[10px] font-medium text-slate-500 opacity-100">
                <span className="text-xs">⌘</span>K
              </kbd>
            </div>
          </div>
        </div>
      </div>

      {/* Invoices Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <h3 className="font-semibold text-slate-700 text-sm">
            قائمة الفواتير ({filteredInvoices.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableCell>رقم الفاتورة</TableCell>
                <TableCell>المنتج</TableCell>
                <TableCell>العميل</TableCell>
                <TableCell>التاريخ</TableCell>
                <TableCell>الكمية</TableCell>
                <TableCell>الإجمالي</TableCell>
                <TableCell>إجراءات</TableCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentInvoices.length > 0 ? (
                currentInvoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell>#{invoice.invoice_number}</TableCell>
                    <TableCell>
                      {invoice.items[0]?.productName || "منتج غير معروف"}
                    </TableCell>
                    <TableCell>
                      {invoice.customer_name === "user" ||
                      !invoice.customer_name ? (
                        <span className="text-slate-400 italic">عميل نقدي</span>
                      ) : (
                        invoice.customer_name
                      )}
                    </TableCell>
                    <TableCell>
                      {new Date(invoice.created_at).toLocaleDateString("ar-EG", {
                        calendar: "gregory",
                      })}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        {invoice.items.reduce(
                          (total, item) => total + item.quantity - (item.returnedQuantity || 0),
                          0
                        )}{" "}
                        قطع
                      </span>
                    </TableCell>
                    <TableCell>
                      {(
                        invoice.items.reduce(
                          (total, item) => total + item.price * (item.quantity - (item.returnedQuantity || 0)),
                          0
                        ) || 0
                      ).toLocaleString("ar-EG")}{" "}
                      ج.م
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setSelectedInvoice(invoice)}
                          className="h-8 w-8 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => printInvoice(invoice)}
                          className="h-8 w-8 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-all"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteInvoice(invoice)}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          title="تسجيل مرتجع للفاتورة"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell>
                    <div>
                      <Search className="h-10 w-10 opacity-20" />
                      <p className="text-base">
                        {searchTerm
                          ? "لا توجد نتائج مطابقة لبحثك"
                          : "لا توجد فواتير مسجلة حتى الآن"}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {filteredInvoices.length > itemsPerPage && (
            <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-t border-slate-200">
              <div className="text-sm text-slate-500">
                عرض من{" "}
                <span className="font-bold">{indexOfFirstInvoice + 1}</span> إلى{" "}
                <span className="font-bold">
                  {Math.min(indexOfLastInvoice, filteredInvoices.length)}
                </span>{" "}
                من <span className="font-bold">{filteredInvoices.length}</span>{" "}
                فاتورة
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 transition-colors"
                >
                  السابق
                </button>

                <div className="flex gap-1">
                  {[...Array(totalPages)].map((_, i) => (
                    <button
                      key={i + 1}
                      onClick={() => setCurrentPage(i + 1)}
                      className={`w-9 h-9 rounded-lg border text-sm font-medium transition-all ${
                        currentPage === i + 1
                          ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                          : "bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 transition-colors"
                >
                  التالي
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Invoice Details Dialog (Shadcn-like Modal) */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  تفاصيل الفاتورة
                </h2>
                <p className="text-sm text-slate-500 font-mono mt-1">
                  #{selectedInvoice.invoice_number}
                </p>
              </div>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-8 text-sm">
              {/* Info Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-slate-50 p-5 rounded-lg border border-slate-100">
                <div className="space-y-1">
                  <p className="text-slate-500 text-xs font-semibold">
                    اسم العميل
                  </p>
                  <p className="font-bold text-slate-900">
                    {selectedInvoice.customer_name}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-slate-500 text-xs font-semibold">
                    التاريخ
                  </p>
                  <p className="font-bold text-slate-900">
                    {new Date(selectedInvoice.created_at).toLocaleDateString(
                      "ar-EG",
                      { calendar: "gregory" }
                    )}
                  </p>
                </div>
                <div className="space-y-1 text-center md:text-right">
                  <p className="text-slate-500 text-xs font-semibold">الوقت</p>
                  <p className="font-bold text-slate-900 whitespace-nowrap">
                    {new Date(selectedInvoice.created_at).toLocaleTimeString(
                      "ar-EG",
                      { hour: "2-digit", minute: "2-digit" }
                    )}
                  </p>
                </div>
              </div>

              {/* Products Table */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-800 flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4" /> الأصناف والمنتجات
                </h4>
                <div className="border border-slate-200 rounded-md overflow-hidden shadow-sm">
                  <Table className="text-center">
                    <TableHeader>
                      <TableRow>
                        <TableHead>المنتج</TableHead>
                        <TableHead>الكمية</TableHead>
                        <TableHead>السعر</TableHead>
                        <TableHead>الاجمالي</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedInvoice.items.map((item, index) => (
                        <TableRow key={index} className="hover:bg-slate-50/50">
                          <TableCell>{item.productName}<p dir="ltr" className="font-mono text-xs text-slate-500">{item.serialNumbers?.join(" / ")}</p>{!!item.returnedQuantity && <p className="text-xs text-amber-700">مرتجع: {item.returnedQuantity}</p>}</TableCell>
                          <TableCell className="px-4 py-3 text-center font-mono text-slate-600">
                            {(item.quantity - (item.returnedQuantity || 0)).toLocaleString("ar-EG")}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-center text-slate-600">
                            {(item.price || 0).toLocaleString("ar-EG")}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-left font-bold text-slate-900">
                            {(
                              (Number(item.price) || 0) *
                              (item.quantity - (item.returnedQuantity || 0))
                            ).toLocaleString("ar-EG")}{" "}
                            ج.م ج.م
                          </TableCell>
                        </TableRow>
                      ))}

                      <TableRow>
                        <TableCell>الإجمالي النهائي</TableCell>
                        <TableCell>
                          {(selectedInvoice.total || 0).toLocaleString("ar-EG")}{" "}
                          ج.م
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/30 flex gap-3">
              <button
                onClick={() => printInvoice(selectedInvoice)}
                className="flex-1 bg-slate-900 text-white rounded-md py-2.5 font-bold hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-sm shadow-slate-200"
              >
                <Printer className="h-4 w-4" />
                طباعة الفاتورة
              </button>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="px-6 py-2.5 border border-slate-200 text-slate-600 rounded-md font-semibold hover:bg-slate-100 transition-all"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
