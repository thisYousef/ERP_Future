import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Edit2, Trash2 } from "lucide-react";
import { supabase, fetchAllRows } from "../utils/supabase/info";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardHeader, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./ui/table";
import Swal from "sweetalert2";
import { BarcodeScanner } from "./BarcodeScanner";
import { BarcodeLabel } from "./BarcodeLabel";
import { erp, kindLabels, parseSerials, statusLabels } from "../utils/erp";

interface Product {
  id: string;
  name: string;
  price: number;
  quantity: number;
  cost: number;
  itemCategory: string;
  barcode: string;
  kind: string;
}
interface Supplier {
  id: string;
  name: string;
}

export function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [stockFilter, setStockFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [serialInput, setSerialInput] = useState("");
  const [serialProduct, setSerialProduct] = useState<Product | null>(null);
  const [serialRows, setSerialRows] = useState<any[]>([]);
  const [labelProduct, setLabelProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    itemCategory: "",
    price: "",
    quantity: "",
    cost: "",
    supplierId: "",
    barcode: "",
    kind: "standard",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [filterCategory, setFilterCategory] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const itemsPerPage = 10;
  // التصنيفات ديناميكية: تُستخرج من المنتجات الموجودة، ويمكن للمستخدم كتابة تصنيف جديد
  const productCategories = useMemo(
    () =>
      Array.from(
        new Set(
          products.map((p) => p.itemCategory?.trim()).filter(Boolean) as string[]
        )
      ).sort((a, b) => a.localeCompare(b, "ar")),
    [products]
  );

  useEffect(() => {
    fetchProducts();
    fetchSuppliers();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      // جلب المنتجات مع بيانات المورد المرتبط بكل منتج
      const data = await fetchAllRows<Product>("products_", "*, suppliers_(name)", { orderColumn: "name" });
      setProducts(data || []);
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const { data, error } = await supabase
        .from("suppliers_") // تأكد من الاسم الصحيح للجدول (بالتعديل من الصورة السابقة)
        .select("id, name")
        .order("name", { ascending: true });

      if (error) throw error;
      setSuppliers(data || []);
    } catch (error) {
      console.error("Error fetching suppliers:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);

    // تجهيز البيانات بنفس أسماء الأعمدة في قاعدة البيانات
    const productData = {
      name: formData.name,
      itemCategory: formData.itemCategory.trim(),
      price: parseFloat(formData.price),
      quantity: parseInt(formData.quantity),
      cost: formData.cost ? parseFloat(formData.cost) : 0,
      supplier_id: formData.supplierId, // تأكد أن الاسم هنا يطابق ما أنشأته في السوبربيز
      barcode: formData.barcode,
      kind: formData.kind,
      serialNumbers: parseSerials(serialInput),
    };

    try {
      let result;

      if (editingProduct) {
        // عملية التحديث (Update)
        result = await supabase
          .from("products_")
          .update(productData)
          .eq("id", editingProduct.id)
          .select(`*, suppliers_ (name)`) // نجلب البيانات مع اسم المورد المحدث
          .single();
      } else {
        // عملية الإضافة (Insert)
        result = await supabase
          .from("products_")
          .insert([productData])
          .select(`*, suppliers_ (name)`) // نجلب البيانات مع اسم المورد الجديد
          .single();
      }

      const { data, error } = result;

      if (error) throw error;

      // تحديث القائمة محلياً فوراً (Optimistic UI)
      if (editingProduct) {
        setProducts((prev) => prev.map((p) => (p.id === data.id ? data : p)));
        Swal.fire({
          icon: "success",
          title: "تم التحديث بنجاح",
          timer: 1500,
          showConfirmButton: false,
        });
      } else {
        setProducts((prev) => [data, ...prev]);
        Swal.fire({
          icon: "success",
          title: "تمت الإضافة بنجاح",
          timer: 1500,
          showConfirmButton: false,
        });
      }

      resetForm();
      // اختياري: لإعادة جلب كل البيانات والتأكد من ترتيبها
      fetchProducts();
    } catch (error: any) {
      console.error("Error saving product:", error);
      Swal.fire("خطأ", error.message || "فشل حفظ البيانات", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    Swal.fire({
      title: "هل أنت متأكد؟",
      text: "لن تتمكن من استعادة هذا المنتج بعد الحذف!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#64748b",
      confirmButtonText: "نعم، احذفه!",
      cancelButtonText: "إلغاء",
      reverseButtons: true,
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          // الحذف المباشر من جدول السوبربيز
          const { error } = await supabase
            .from("products_")
            .delete()
            .eq("id", id);

          if (error) throw error;

          // تحديث القائمة محلياً فوراً (أسرع من إعادة الجلب الكامل)
          setProducts((prev) => prev.filter((product) => product.id !== id));

          Swal.fire({
            title: "تم الحذف!",
            text: "تم حذف المنتج بنجاح.",
            icon: "success",
            timer: 1500,
            showConfirmButton: false,
          });
        } catch (error: any) {
          console.error("Error deleting:", error);
          Swal.fire("خطأ!", "فشل الحذف: " + error.message, "error");
        }
      }
    });
  };

  const handleEdit = (product: any) => {
    setSerialInput("");
    setEditingProduct(product);

    setFormData({
      name: product.name,
      itemCategory: product.itemCategory,
      price: product.price.toString(),
      quantity: product.quantity.toString(),
      cost: product.cost?.toString() || "",
      // التأكد من جلب معرف المورد بالاسم الصحيح من قاعدة البيانات
      supplierId: product.supplier_id || "",
      barcode: product.barcode || "",
      kind: product.kind || "standard",
    });

    setShowForm(true);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      itemCategory: "",
      price: "",
      quantity: "",
      cost: "",
      supplierId: "",
      barcode: "",
      kind: "standard",
    });
    setEditingProduct(null);
    setSerialInput("");
    setShowForm(false);
  };
  const finalFilteredProducts = useMemo(() => {
    const lowSearch = searchTerm.toLowerCase().trim();

    return products.filter((p) => {
      // 1. فلتر البحث
      const matchesSearch = p.name.toLowerCase().includes(lowSearch) || p.barcode?.toLowerCase().includes(lowSearch);

      // 2. فلتر التصنيف (Category)
      const matchesCategory =
        filterCategory === "" || p.itemCategory === filterCategory;

      // 3. فلتر حالة المخزون (Stock Status)
      const qty = p.quantity || 0;
      let matchesStock = true;

      if (stockFilter === "out_of_stock") {
        matchesStock = qty === 0;
      } else if (stockFilter === "low_stock") {
        matchesStock = qty > 0 && qty < 10; // تنبيه النواقص
      } else if (stockFilter === "in_stock") {
        matchesStock = qty >= 10;
      }

      // يجب أن تتحقق جميع الشروط معاً (AND)
      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, searchTerm, filterCategory, stockFilter]); // لا تنسى إضافة stockFilter هنا كـ dependency

  // حساب العناصر الحالية بناءً على المصفوفة المصفاة
  const { currentItems, totalPages, indexOfFirstItem, indexOfLastItem } =
    useMemo(() => {
      const lastItem = currentPage * itemsPerPage;
      const firstItem = lastItem - itemsPerPage;
      return {
        currentItems: finalFilteredProducts.slice(firstItem, lastItem),
        totalPages: Math.ceil(finalFilteredProducts.length / itemsPerPage),
        indexOfFirstItem: firstItem,
        indexOfLastItem: lastItem,
      };
    }, [finalFilteredProducts, currentPage, itemsPerPage]);

  // إعادة الترقيم عند تغيير البحث
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, formData.itemCategory]);

  const showSerials = async (product: Product) => {
    try {
      const rows = await erp({ action: "serials", productId: product.id });
      setSerialRows(rows); setSerialProduct(product); setSerialInput("");
    } catch (error: any) { Swal.fire("خطأ", error.message, "error"); }
  };

  const registerSerials = async () => {
    if (!serialProduct || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await erp({ action: "register", productId: serialProduct.id, serialNumbers: parseSerials(serialInput) });
      await showSerials(serialProduct);
    } catch (error: any) { Swal.fire("خطأ", error.message, "error"); }
    finally { setIsSubmitting(false); }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {labelProduct && <div className="fixed inset-0 bg-slate-900/50 z-50 grid place-items-center p-4"><section role="dialog" aria-modal="true" aria-label="ملصق الباركود" className="bg-white rounded-xl p-6 max-w-md w-full space-y-4"><BarcodeLabel value={labelProduct.barcode} name={labelProduct.name} /><button onClick={() => setLabelProduct(null)} className="border rounded-lg px-4 py-2">إغلاق</button></section></div>}
      {serialProduct && <div className="fixed inset-0 bg-slate-900/50 z-50 grid place-items-center p-4"><section role="dialog" aria-modal="true" aria-label="سيريالات المنتج" className="bg-white rounded-xl p-6 max-w-xl w-full max-h-[90vh] overflow-y-auto space-y-4" dir="rtl">
        <div className="flex justify-between gap-3"><h2 className="font-bold">سيريالات {serialProduct.name}</h2><button disabled={isSubmitting} onClick={() => setSerialProduct(null)}>إغلاق</button></div>
        <p className="text-sm text-slate-600">المخزون: {serialProduct.quantity} — سيريالات متاحة: {serialRows.filter((row) => row.status === "in_stock").length}</p>
        <p className="text-sm text-amber-800">هذا التسجيل يربط السيريالات بالمخزون الموجود دون زيادة الكمية. أضف الأجهزة الجديدة من المشتريات.</p>
        <BarcodeScanner onScan={(code) => setSerialInput((previous) => `${previous}${previous ? "\n" : ""}${code}`)} placeholder="سيريال قطعة موجودة في المخزن" />
        <label htmlFor="register-serials" className="block text-sm">سيريال لكل سطر</label><textarea id="register-serials" value={serialInput} onChange={(event) => setSerialInput(event.target.value)} dir="ltr" rows={4} className="border rounded-lg p-3 w-full font-mono" />
        <button onClick={registerSerials} disabled={isSubmitting || !serialInput.trim()} className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50">{isSubmitting ? "جاري الحفظ..." : "تسجيل السيريالات"}</button>
        <div className="divide-y">{serialRows.map((row) => <div key={row.id} className="flex justify-between gap-3 py-2 text-sm"><span dir="ltr" className="font-mono">{row.serialNumber}</span><span>{statusLabels[row.status]}</span></div>)}</div>
      </section></div>}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white rounded-2xl p-6 shadow-lg border border-slate-100">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-1">
            إدارة المنتجات
          </h1>
          <p className="text-sm text-slate-500">
            إضافة وتعديل وإدارة المخزون والمنتجات
          </p>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(true); }} size="md">
          <Plus className="w-4 h-4" />
          إضافة منتج جديد
        </Button>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between"></div>
            <Card className="animate-slide-in border border-slate-100">
              <CardHeader className="bg-gradient-to-br from-slate-50 to-white border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-blue-600 rounded-xl shadow-lg shadow-cyan-500/20">
                    <Plus className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {editingProduct ? "تعديل المنتج" : "إضافة منتج جديد"}
                  </h3>
                </div>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSubmit}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  <div className="md:col-span-2 space-y-3">
                    <BarcodeScanner onScan={(code) => setFormData((previous) => ({ ...previous, barcode: code }))} placeholder="باركود الشركة المصنعة (اختياري)" />
                    <Input label="الباركود" value={formData.barcode} onChange={(event) => setFormData({ ...formData, barcode: event.target.value })} placeholder="يُنشأ باركود داخلي تلقائياً إذا تركته فارغاً" />
                    <label className="text-sm font-medium" htmlFor="product-kind">نوع الجهاز وتتبع السيريال</label>
                    <select id="product-kind" value={formData.kind} onChange={(event) => setFormData({ ...formData, kind: event.target.value })} className="w-full rounded-lg border p-3">
                      {Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    {!editingProduct && formData.kind !== "standard" && <div className="space-y-2">
                      <label htmlFor="initial-serials">سيريالات المخزون الأولي — سيريال لكل قطعة</label>
                      <BarcodeScanner onScan={(code) => setSerialInput((previous) => `${previous}${previous ? "\n" : ""}${code}`)} placeholder="امسح سيريال الجهاز" />
                      <textarea id="initial-serials" value={serialInput} onChange={(event) => setSerialInput(event.target.value)} className="w-full rounded-lg border p-3 font-mono" dir="ltr" rows={3} placeholder="سيريال في كل سطر" />
                    </div>}
                    {editingProduct && formData.kind !== "standard" && <p className="text-sm text-amber-700">سجل سيريالات المخزون المستورد من زر «السيريالات». تُضاف القطع الجديدة من المشتريات.</p>}
                  </div>
                  <Input
                    label="اسم المنتج"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="أدخل اسم المنتج"
                  />
                  {/*        item category box */}
                  <div className="space-y-2 text-right">
                    <label htmlFor="product-category" className="text-sm font-medium">
                      التصنيف
                    </label>
                    <input
                      id="product-category"
                      type="text"
                      list="product-categories-list"
                      required
                      autoComplete="off"
                      value={formData.itemCategory}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          itemCategory: e.target.value,
                        })
                      }
                      placeholder="اكتب تصنيفاً جديداً أو اختر من القائمة"
                      className="w-full h-10 px-3 py-2 bg-white border border-slate-200 rounded-md text-sm ring-offset-white focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2"
                    />
                    <datalist id="product-categories-list">
                      {productCategories.map((category) => (
                        <option key={category} value={category} />
                      ))}
                    </datalist>
                  </div>
                  {/* supliers box */}
                  <div className="space-y-2 text-right">
                    <label className="text-sm font-medium">اختيار المورد</label>
                    <div className="relative">
                      <select
                        value={formData.supplierId}
                        required
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            supplierId: e.target.value,
                          })
                        }
                        className="w-full h-10 px-3 py-2 bg-white border border-slate-200 rounded-md text-sm outline-none focus:ring-2 focus:ring-cyan-500 appearance-none cursor-pointer transition-all"
                      >
                        <option value="" disabled>
                          -- اختر المورد الذي تم الشراء منه --
                        </option>
                        {suppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>
                            {supplier.name}
                          </option>
                        ))}
                      </select>
                      {/* أيقونة السهم الصغير */}
                      <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400">
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  <Input
                    label="السعر (جنيه)"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.price}
                    onChange={(e) =>
                      setFormData({ ...formData, price: e.target.value })
                    }
                    placeholder="0.00"
                  />
                  <Input
                    label="الكمية"
                    type="number"
                    max="1000000"
                    min="0"
                    disabled={!!editingProduct && editingProduct.kind !== "standard"}
                    required
                    value={formData.quantity}
                    onChange={(e) =>
                      setFormData({ ...formData, quantity: e.target.value })
                    }
                    placeholder="0"
                  />
                  <Input
                    label="التكلفة (جنيه)"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.cost}
                    onChange={(e) =>
                      setFormData({ ...formData, cost: e.target.value })
                    }
                    placeholder="0.00"
                  />
                  <div className="md:col-span-2 flex gap-3 mt-2">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          جاري الحفظ...
                        </div>
                      ) : editingProduct ? (
                        "تحديث المنتج"
                      ) : (
                        "إضافة المنتج"
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={resetForm}
                    >
                      إلغاء
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      <Card className="border border-slate-100">
        <CardContent className="py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="relative w-full md:w-64">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="البحث عن منتج..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pr-10 pl-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
            />
          </div>
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            {/* Stock Status Filter */}
            <div className="w-52 md:w-64">
              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                className="w-56 h-10 px-3 py-2 bg-white border border-slate-200 rounded-md text-sm cursor-pointer"
              >
                <option value="all">عرض كل المخزون</option>
                <option value="in_stock">متوفر (مخزون جيد)</option>
                <option value="low_stock">مخزون منخفض (أقل من 10)</option>
                <option value="out_of_stock">نفذت الكمية</option>
              </select>
            </div>
            {/* Filter Product by category */}
            <div className="w-52">
              <div className="md:col-span-2 space-y-2 text-right">
                <div>
                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="w-56 h-10 px-3 py-2 bg-white border border-slate-200 rounded-md text-sm cursor-pointer"
                  >
                    <option value="">عرض كل التصنيفات</option>
                    {productCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      {loading ? (
        <div className="flex flex-col items-center justify-center h-96 bg-white rounded-2xl border border-dashed border-slate-200">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-cyan-600 mb-4"></div>
          <p className="text-slate-500 animate-pulse">جاري تحديث المخزون...</p>
        </div>
      ) : (
        <>
          {/* Products Table */}
          <Card className="border border-slate-100">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>اسم المنتج</TableHead>
                    <TableHead>التصنيف</TableHead>
                    <TableHead>السعر</TableHead>
                    <TableHead>الكمية</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>الإجراءات</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {currentItems.length > 0 ? (
                    currentItems.map((product) => (
                      <TableRow
                        key={product.id}
                        className="hover:bg-slate-50/50"
                      >
                        <TableCell className="font-semibold">
                          {product.name}
                          <span className="block text-xs text-slate-500 mt-1">{kindLabels[product.kind]}</span>
                          <span dir="ltr" className="block text-xs font-mono text-slate-500 mt-1">{product.barcode}</span>
                        </TableCell>
                        <TableCell>
                          <Badge>{product.itemCategory}</Badge>
                        </TableCell>
                        <TableCell className="text-emerald-600 font-bold">
                          {product.price.toLocaleString("ar-EG")} ج.م
                        </TableCell>
                        <TableCell>{product.quantity}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              product.quantity > 3
                                ? "success"
                                : product.quantity > 0
                                ? "warning"
                                : "danger"
                            }
                          >
                            {product.quantity > 3
                              ? "متوفر"
                              : product.quantity > 0
                              ? "منخفض"
                              : "نفذ"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <button onClick={() => setLabelProduct(product)} className="px-2 text-blue-700 text-xs">الباركود</button>
                            {product.kind !== "standard" && <button onClick={() => showSerials(product)} className="px-2 text-blue-700 text-xs">السيريالات</button>}
                            <button
                              onClick={() => handleEdit(product)}
                              className="p-2 text-cyan-600 hover:bg-cyan-50 rounded-lg active:scale-90"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(product.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg active:scale-90"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
                            <Search className="w-8 h-8 text-slate-400" />
                          </div>
                          <p className="text-sm text-slate-500">
                            {searchTerm
                              ? "لا توجد نتائج للبحث"
                              : "لا توجد منتجات. ابدأ بإضافة منتج جديد"}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </TableBody>
              </Table>
            </CardContent>
            {finalFilteredProducts.length > itemsPerPage && (
              <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-t border-slate-100">
                <div className="text-sm text-slate-500">
                  عرض <span className="font-bold">{indexOfFirstItem + 1}</span>{" "}
                  إلى{" "}
                  <span className="font-bold">
                    {Math.min(indexOfLastItem, finalFilteredProducts.length)}
                  </span>{" "}
                  من{" "}
                  <span className="font-bold">
                    {finalFilteredProducts.length}
                  </span>{" "}
                  منتج
                </div>

                <div className="flex gap-2 items-center">
                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(prev - 1, 1))
                    }
                    disabled={currentPage === 1}
                    className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50 shadow-sm"
                  >
                    السابق
                  </button>

                  {/* عرض رقم الصفحة الحالية فقط */}
                  <div className="flex items-center px-4 h-9 rounded-lg border border-cyan-100 bg-cyan-50 text-cyan-700 font-bold text-sm">
                    صفحة {currentPage} من {totalPages}
                  </div>

                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                    }
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50 shadow-sm"
                  >
                    التالي
                  </button>
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
