import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  ShoppingCart,
  Printer,
  FileText,
  Save,
} from "lucide-react";
import Swal from "sweetalert2";

import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardHeader, CardContent, CardTitle } from "./ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./ui/table";
import { supabase } from "@/utils/supabase/info";

interface Product {
  id: string;
  name: string;
  price: number;
  itemCategory: string;
  quantity: number;
  cost?: number;
  created_at: string;
  customer_name?: string;
}

interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
}

export function Sales() {
  const [products, setProducts] = useState<Product[]>([]);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [customerName, setCustomerName] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [discount, setDiscount] = useState("0");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [customers, setCustomers] = useState<
    Array<{ id: string; name: string }>
  >([]);

  useEffect(() => {
    fetchProducts();
    generateInvoiceNumber();
    fetchCustomers();
  }, []);
  const resetForm = () => {
    setSaleItems([]);
    setSelectedProduct("");
    setQuantity("1");
    setCustomerName("");
    setSelectedCustomerId("");
    setDiscount("0");
    generateInvoiceNumber();
  };

  const fetchProducts = async () => {
    try {
      // جلب المنتجات التي كميتها أكبر من 0 فقط مباشرة من السيرفر
      const { data, error } = await supabase
        .from("products_")
        .select("*")
        .gt("quantity", 0) // شرط: الكمية أكبر من 0
        .order("name", { ascending: true });

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error("Error fetching products:", error);
      // يمكنك إضافة تنبيه للمستخدم هنا في حالة فشل الاتصال
    }
  };
  const fetchCustomers = async () => {
    const { data, error } = await supabase
      .from("customers_")
      .select("id, name")
      .order("name", { ascending: true });

    if (!error && data) {
      setCustomers(data);
    }
  };

  const generateInvoiceNumber = async () => {
    try {
      const { data: lastInvoice } = await supabase
        .from("sales_")
        .select("invoice_number")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(); // استخدام maybeSingle أفضل لتجنب الأخطاء إذا كان الجدول فارغاً

      let nextNumber = 1;
      if (lastInvoice?.invoice_number) {
        const parts = lastInvoice.invoice_number.split("-");
        const lastNum = parseInt(parts[parts.length - 1]);
        if (!isNaN(lastNum)) nextNumber = lastNum + 1;
      }

      const datePart = new Date().toISOString().split("T")[0].replace(/-/g, "");
      const newNo = `INV-${datePart}-${String(nextNumber).padStart(5, "0")}`;

      // التعديل الجوهري: تحديث الـ State لتظهر في الواجهة
      setInvoiceNumber(newNo);
      return newNo;
    } catch (error) {
      console.error("Error generating invoice number:", error);
    }
  };

  // 2. استخراج التصنيفات الفريدة من قائمة المنتجات الأصلية
  const categories = [
    "all",
    ...new Set(products.map((p) => p.itemCategory).filter(Boolean)),
  ];
  // 3. تصفية قائمة المنتجات بناءً على التصنيف المختار
  const filteredProducts =
    selectedCategory === "all"
      ? products
      : products.filter((p) => p.itemCategory === selectedCategory);

  const addItem = () => {
    const product = products.find((p) => p.id === selectedProduct);
    if (!product) return;

    const qty = parseInt(quantity);
    if (qty <= 0 || qty > product.quantity) {
      Swal.fire({
        icon: "error",
        title: "معذرة...",
        text: "الكمية غير كافيه!",
      });
      return;
    }

    const existingItem = saleItems.find(
      (item) => item.productId === product.id
    );
    if (existingItem) {
      setSaleItems(
        saleItems.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + qty }
            : item
        )
      );
    } else {
      setSaleItems([
        ...saleItems,
        {
          productId: product.id,
          productName: product.name,
          quantity: qty,
          price: product.price,
        },
      ]);
    }

    setSelectedProduct("");
    setQuantity("1");
  };

  const removeItem = (productId: string) => {
    setSaleItems(saleItems.filter((item) => item.productId !== productId));
  };

  const calculateTotal = () => {
    // return saleItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    // 1. حساب المجموع الفرعي (قبل الخصم)
    const subtotal = saleItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    // 2. تحويل قيمة الخصم إلى رقم (مع معالجة حالة الإدخال الفارغ)
    const discountValue = parseFloat(discount) || 0;

    // 3. حساب الإجمالي النهائي (المجموع - الخصم)
    // استخدمنا Math.max لضمان عدم ظهور إجمالي بالسالب إذا كان الخصم أكبر من المجموع
    return Math.max(0, subtotal - discountValue);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saleItems.length === 0) return;

    setIsSubmitting(true);

    try {
      // --- التعديل هنا: توليد رقم الفاتورة التسلسلي الجديد قبل أي شيء ---
      const finalInvoiceNo = await generateInvoiceNumber();

      // 1. حساب الإجمالي والأرباح
      const totalAmount = calculateTotal();
      const totalProfit = saleItems.reduce((sum, item) => {
        const product = products.find((p) => p.id === item.productId);
        const cost = product?.cost || 0;
        return sum + (item.price - cost) * item.quantity;
      }, 0);

      const selectedCustomerData = customers.find(
        (c) => c.id === selectedCustomerId
      );
      const finalCustomerName = selectedCustomerData
        ? selectedCustomerData.name
        : customerName || "عميل نقدي";

      // 2. تجهيز بيانات الفاتورة (استخدام finalInvoiceNo)
      const saleData = {
        invoice_number: finalInvoiceNo, // تم التغيير هنا
        customer_name: finalCustomerName,
        profit: totalProfit,
        items: saleItems,
        customer_id: selectedCustomerId || null,
        total: totalAmount,
        discount: parseFloat(discount) || 0,
      };

      // 3. حفظ الفاتورة في Supabase
      const { data: insertedSale, error: saleError } = await supabase
        .from("sales_")
        .insert([saleData])
        .select()
        .single();

      if (saleError) throw saleError;

      // 4. تسجيل المديونية (استخدام finalInvoiceNo في الوصف)
      if (selectedCustomerId) {
        const { error: paymentError } = await supabase
          .from("customer_payments")
          .insert([
            {
              customer_id: selectedCustomerId,
              invoice_id: insertedSale.id,
              amount: totalAmount,
              type: "دين",
              description: `فاتورة مبيعات رقم ${finalInvoiceNo}`, // تم التغيير هنا
            },
          ]);
        if (paymentError) throw paymentError;

        // تحديث رصيد العميل
        const { data: customer } = await supabase
          .from("customers_")
          .select("balance")
          .eq("id", selectedCustomerId)
          .single();
        await supabase
          .from("customers_")
          .update({ balance: (customer?.balance || 0) + totalAmount })
          .eq("id", selectedCustomerId);
      }

      // 5. تحديث المخزون
      const updatePromises = saleItems.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        return supabase
          .from("products_")
          .update({ quantity: (product?.quantity || 0) - item.quantity })
          .eq("id", item.productId);
      });
      await Promise.all(updatePromises);

      Swal.fire("تم!", `حفظت الفاتورة رقم ${finalInvoiceNo} بنجاح`, "success");
      resetForm();
      fetchProducts();
    } catch (error: any) {
      Swal.fire("خطأ", error.message, "error");
    } finally {
      setIsSubmitting(false);
    }
  };
  const printInvoice = (sale: any) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    // حساب المجموع الفرعي (قبل الخصم) للعرض في الفاتورة
    const subtotal = sale.items.reduce(
      (sum: number, item: any) => sum + item.price * item.quantity,
      0
    );
    const discountAmount = sale.discount || 0;

    const html = `
    <!DOCTYPE html>
    <html dir="rtl">
    <head>
      <meta charset="UTF-8">
      <title>فاتورة ${sale.invoiceNumber}</title>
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
        <p>رقم الفاتورة: ${sale.invoiceNumber}</p>
        <p>التاريخ: ${new Date().toLocaleDateString("ar-EG", { calendar: "gregory" })}</p>
      </div>

      <div style="margin-bottom: 20px;">
        <p><strong>العميل:</strong> ${sale.customerName || "عميل نقدي"}</p>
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
          ${sale.items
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
        <tr>
          <td>المجموع الفرعي:</td>
          <td>${subtotal.toLocaleString()} جنيه</td>
        </tr>
        ${
          discountAmount > 0
            ? `
        <tr class="discount-row">
          <td>الخصم:</td>
          <td>- ${discountAmount.toLocaleString()} جنيه</td>
        </tr>
        `
            : ""
        }
        <tr class="total-row">
          <td>الإجمالي النهائي:</td>
          <td>${sale.total.toLocaleString()} جنيه</td>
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

  return (
    <div className="space-y-6 p-2 rtl text-right" dir="rtl">
      {/* Header Section */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShoppingCart className="h-7 w-7 text-primary" />
          نقطة البيع
        </h1>
        <p className="text-muted-foreground text-sm">
          إنشاء عمليات بيع جديدة وإصدار الفواتير الفورية
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side - Forms & Table */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Invoice & Product Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-muted-foreground" />
                بيانات الفاتورة والمنتج
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Row 1: Invoice Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label>رقم الفاتورة</label>
                  <Input
                    value={invoiceNumber || "جاري التحميل..."}
                    readOnly
                    className="bg-muted font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">اختيار العميل</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full p-2 border rounded-lg bg-white"
                  >
                    <option value="">-- عميل نقدي --</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Product Selection */}

              {/* أولاً: اختيار التصنيف (فلتر) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-bold text-slate-600">
                    تصفية حسب الفئة
                  </label>
                  <div className="relative">
                    <select
                      value={selectedCategory}
                      onChange={(e) => {
                        setSelectedCategory(e.target.value);
                        setSelectedProduct("");
                      }}
                      className="w-full h-11 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <option value="all">كل الفئات</option>
                      {categories.map(
                        (cat) =>
                          // نتجنب تكرار "all" في القائمة
                          cat !== "all" && (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          )
                      )}
                    </select>
                  </div>
                </div>

                {/* ثانياً: اختيار المنتج (الذي تمت تصفيته) */}
                <div>
                  <label
                    htmlFor="product-select"
                    className="text-sm font-bold text-slate-600"
                  >
                    اختيار المنتج
                  </label>
                  <div className="relative">
                    <select
                      id="product-select"
                      value={selectedProduct}
                      onChange={(e) => setSelectedProduct(e.target.value)}
                      className="w-full h-11 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="" disabled>
                        اختر المنتج...
                      </option>
                      {filteredProducts.map((product) => (
                        <option key={product.id} value={product.id.toString()}>
                          {product.name} ({product.price.toLocaleString()} جنيه)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Items Table */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold">
                المنتجات المضافة ({saleItems.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="text-right">المنتج</TableHead>
                      <TableHead className="text-center">الكمية</TableHead>
                      <TableHead className="text-center">السعر</TableHead>
                      <TableHead className="text-center">الإجمالي</TableHead>
                      <TableHead className="text-left w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {saleItems.length === 0 ? (
                      <TableRow>
                        <TableCell className="h-32 text-center text-muted-foreground">
                          لا توجد منتجات في السلة حالياً
                        </TableCell>
                      </TableRow>
                    ) : (
                      saleItems.map((item) => (
                        <TableRow
                          key={item.productId}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <TableCell className="font-medium">
                            {item.productName}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.quantity}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.price.toLocaleString()} جنيه
                          </TableCell>
                          <TableCell className="text-center font-bold text-emerald-600">
                            {(item.price * item.quantity).toLocaleString()} جنيه
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              onClick={() => removeItem(item.productId)}
                              className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* left Side - Invoice Summary Card */}
        <div className="lg:col-span-1">
          <Card className="sticky top-6 border-2 border-primary/10 shadow-md">
            <CardHeader className="bg-muted/30">
              <CardTitle className="text-xl">ملخص الحساب</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">عدد الأصناف</span>
                  <span className="font-semibold">
                    {saleItems.length} منتجات
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">إجمالي القطع</span>
                  <span className="font-semibold">
                    {saleItems.reduce(
                      (sum, item) => sum + Number(item.quantity),
                      0
                    )}{" "}
                    قطعة
                  </span>
                </div>

                <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  {/* المجموع قبل الخصم */}
                  <div className="flex justify-between text-sm text-slate-600 font-bold">
                    <span>المجموع الفرعي:</span>
                    <span>
                      {saleItems
                        .reduce(
                          (sum, item) => sum + item.price * item.quantity,
                          0
                        )
                        .toLocaleString()}{" "}
                      جنيه
                    </span>
                  </div>

                  {/* حقل إدخال الخصم */}
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-slate-600">
                      الخصم (جنيه):
                    </span>
                    <input
                      type="number"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      className="w-24 h-9 text-center border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none font-bold text-red-600"
                      placeholder="0"
                    />
                  </div>

                  {/* الخط الفاصل */}
                  <div className="border-t border-dashed border-slate-300 my-2"></div>

                  {/* الإجمالي النهائي */}
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-black text-slate-800">
                      الإجمالي:
                    </span>
                    <span className="text-2xl font-black text-blue-600">
                      {calculateTotal().toLocaleString()} جنيه
                    </span>
                  </div>
                </div>
              </div>
              {/* Row 3: Quantity and Add Button */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end pt-4 border-t border-dashed">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-600">
                    الكمية المطلوبة
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="h-11 text-center font-bold text-lg"
                  />
                </div>

                <div className="md:col-span-2">
                  <Button
                    onClick={addItem}
                    disabled={!selectedProduct}
                    className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg shadow-blue-200 flex items-center justify-center gap-2 transition-all active:scale-95"
                  >
                    <Plus className="h-5 w-5" />
                    إضافة المنتج للسلة
                  </Button>
                </div>
              </div>
              <div className="flex flex-col gap-3 pt-4">
                <Button
                  size="lg"
                  className="w-full h-12 text-lg font-bold gap-2 shadow-lg shadow-primary/20"
                  disabled={saleItems.length === 0}
                  onClick={handleSubmit}
                >
                  <Save className="h-5 w-5" />
                  {isSubmitting ? "جاري الحفظ..." : "حفظ الفاتورة"}
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full h-12 gap-2"
                  disabled={saleItems.length === 0}
                  onClick={() => {
                    // إنشاء كائن فاتورة مؤقت للطباعة قبل الحفظ أو بعده
                    const currentInvoice = {
                      invoiceNumber,
                      customerName: customerName || "عميل",
                      items: saleItems,
                      discount: parseFloat(discount || "0"),
                      total: calculateTotal(),
                      createdAt: new Date().toISOString(),
                    };
                    printInvoice(currentInvoice);
                  }}
                >
                  <Printer className="h-5 w-5" />
                  طباعة PDF / معاينة
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
