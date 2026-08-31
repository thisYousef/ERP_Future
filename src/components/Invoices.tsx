import { useEffect, useState } from "react";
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
import { supabase } from "@/utils/supabase/info";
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
  }>;
  created_at: string;
}

export function Invoices() {
  const [invoices, setInvoices] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState<Sale | null>(null);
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
      const { data, error } = await supabase
        .from("sales_")
        .select("*")
        .order("created_at", { ascending: false }); // ترتيب تنازلي (الأحدث أولاً)

      if (error) throw error;

      setInvoices(data || []);
    } catch (error: any) {
      console.error("Error fetching invoices:", error);
      Swal.fire("خطأ", "فشل جلب قائمة الفواتير: " + error.message, "error");
    } finally {
      setLoading(false);
    }
  };
  const handleDeleteInvoice = async (invoice: any) => {
    const { value: deleteType } = await Swal.fire({
      title: "حذف الفاتورة",
      html: `
      <div class="text-right p-2">
        <p class="mb-4">رقم الفاتورة: <b>${invoice.invoice_number}</b></p>
        <p class="text-sm font-bold text-slate-500 mb-4 px-1">اختر طريقة التعامل مع الأصناف:</p>        
        <ul>
            <li class="flex">
              <span class="block font-bold text-slate-800">:إرجاع للمخزن (مرتجع)</span>
              <span class="block text-xs text-slate-500 mt-1">(إن وجد) سيتم إضافة الكميات المباعة مرة أخرى للمخزون وتعديل رصيد العميل.</span>
            </li>
            <li class="flex">
              <span class="block font-bold text-slate-800">:حذف السجل فقط</span>
              <span class="block text-xs text-slate-500 mt-1">سيتم حذف الفاتورة من التقارير فقط دون المساس بالكميات الحالية في المخزن.</span>
            </li>
        </ul>
      </div>
    `,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "تأكيد الحذف",
      cancelButtonText: "إلغاء",
      input: "radio",
      inputOptions: {
        return_stock: "إرجاع للمخزن (مرتجع)",
        keep_stock: "حذف السجل فقط",
      },
      inputValidator: (value) => {
        if (!value) return "يجب اختيار أحد الخيارات!";
      },
    });

    if (deleteType) {
      try {
        Swal.fire({
          title: "جاري الحذف...",
          didOpen: () => Swal.showLoading(),
        });

        // 1. إذا اختار المستخدم إرجاع المنتجات للمخزن
        if (deleteType === "return_stock") {
          for (const item of invoice.items) {
            // جلب الكمية الحالية للمنتج
            const { data: prod } = await supabase
              .from("products_")
              .select("quantity")
              .eq("id", item.productId)
              .single();

            // إعادة الكمية المباعة للمخزون
            await supabase
              .from("products_")
              .update({ quantity: (prod?.quantity || 0) + item.quantity })
              .eq("id", item.productId);
          }
        }

        // 2. إذا كانت الفاتورة مرتبطة بعميل (مديونية)، يجب خصم المبلغ من رصيده
        if (invoice.customer_id) {
          const { data: customer } = await supabase
            .from("customers_")
            .select("balance")
            .eq("id", invoice.customer_id)
            .single();

          await supabase
            .from("customers_")
            .update({ balance: (customer?.balance || 0) - invoice.total })
            .eq("id", invoice.customer_id);

          // حذف سجل الدفعة المرتبطة من جدول customer_payments
          await supabase
            .from("customer_payments")
            .delete()
            .eq("invoice_id", invoice.id);
        }

        // 3. حذف الفاتورة نهائياً
        const { error } = await supabase
          .from("sales_")
          .delete()
          .eq("id", invoice.id);

        if (error) throw error;

        Swal.fire(
          "تم!",
          "تم حذف الفاتورة وتحديث البيانات بناءً على اختيارك",
          "success"
        );
        fetchInvoices(); // دالة تحديث قائمة الفواتير
      } catch (error: any) {
        Swal.fire("خطأ", error.message, "error");
      }
    }
  };

  const printInvoice = (invoice: Sale) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const html = `
    <!DOCTYPE html>
    <html dir="rtl">
    <head>
      <meta charset="UTF-8">
      <title>فاتورة ${invoice.invoice_number}</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 30px; }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 10px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #ddd; padding: 12px; text-align: right; }
        th { background-color: #f8f9fa; }
        .summary-table { width: 40%; margin-right: auto; margin-left: 0; }
        .summary-table td { border: none; padding: 5px 12px; }
        .total-row { font-weight: bold; font-size: 1.2rem; color: #059669; border-top: 2px solid #333 !important; }
        .discount-row { color: #dc2626; font-weight: bold; }
        @media print { .no-print { display: none; } }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>فاتورة مبيعات</h1>
        <p>رقم الفاتورة: ${invoice.invoice_number}</p>
        <p>التاريخ: ${new Date().toLocaleDateString("ar-EG", { calendar: "gregory" })}</p>
      </div>

      <div style="margin-bottom: 20px;">
        <p><strong>العميل:</strong> ${invoice.customer_name || "عميل نقدي"}</p>
      </div>

      <table>
        <thead>
          <tr>
            <th>المنتج</th>
            <th>الكمية</th>
            <th>السعر</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          ${invoice.items
            .map(
              (item: any) => `
            <tr>
              <td>${item.productName}</td>
              <td>${item.quantity}</td>
              <td>${item.price.toLocaleString()} ج.م</td>
              <td>${(item.price * item.quantity).toLocaleString()} ج.م</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>

      <table class="summary-table">
        
        <tr class="total-row">
          <td>الإجمالي النهائي:</td>
          <td>${invoice.total.toLocaleString()} جنيه</td>
        </tr>
      </table>

      <div style="margin-top: 50px; text-align: center;" class="no-print">
        <button onclick="window.print()" style="padding: 10px 20px; cursor: pointer;">طباعة الآن</button>
      </div>

      <script>
        window.onload = function() { 
          // window.print(); // فعل هذا السطر إذا أردت فتح نافذة الطباعة تلقائياً
        }
      </script>
    </body>
    </html>
  `;

    printWindow.document.write(html);
    printWindow.document.close();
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
                          (total, item) => total + item.quantity,
                          0
                        )}{" "}
                        قطع
                      </span>
                    </TableCell>
                    <TableCell>
                      {(
                        invoice.items.reduce(
                          (total, item) => total + item.price * item.quantity,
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
                          title="حذف الفاتورة"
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
                          <TableCell>{item.productName}</TableCell>
                          <TableCell className="px-4 py-3 text-center font-mono text-slate-600">
                            {(item.quantity || 0).toLocaleString("ar-EG")}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-center text-slate-600">
                            {(item.price || 0).toLocaleString("ar-EG")}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-left font-bold text-slate-900">
                            {(
                              (Number(item.price) || 0) *
                              (Number(item.quantity) || 0)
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
