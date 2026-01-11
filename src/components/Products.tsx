import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Edit2, Trash2 } from "lucide-react";
import { supabase } from "../utils/supabase/info";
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

interface Product {
  id: string;
  name: string;
  price: number;
  quantity: number;
  cost: number;
  itemCategory: string;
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
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    itemCategory: "",
    price: "",
    quantity: "",
    cost: "",
    supplierId: "",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [filterCategory, setFilterCategory] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const itemsPerPage = 10;
  const productCategories = [
    "لابتوب",
    "شنط وكفرات لابتوب",
    "فلاشات وكروت",
    "صوتيات",
    "PC مكتبي",
    "شاشات",
    "كاميرات ومستلزماتها",
    "اكسسوار",
  ];

  useEffect(() => {
    fetchProducts();
    fetchSuppliers();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      // جلب المنتجات مع بيانات المورد المرتبط بكل منتج
      const { data, error } = await supabase
        .from("products_")
        .select(
          `
        *,
        suppliers_ (name) 
      `
        ) // ملاحظة: استخدم اسم الجدول كما هو في Supabase (ربما suppliers_ كما في الصورة السابقة)
        .order("name", { ascending: true });
      if (error) throw error;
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
      itemCategory: formData.itemCategory,
      price: parseFloat(formData.price),
      quantity: parseInt(formData.quantity),
      cost: formData.cost ? parseFloat(formData.cost) : 0,
      supplier_id: formData.supplierId, // تأكد أن الاسم هنا يطابق ما أنشأته في السوبربيز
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
    setEditingProduct(product);

    setFormData({
      name: product.name,
      itemCategory: product.itemCategory,
      price: product.price.toString(),
      quantity: product.quantity.toString(),
      cost: product.cost?.toString() || "",
      // التأكد من جلب معرف المورد بالاسم الصحيح من قاعدة البيانات
      supplierId: product.supplier_id || "",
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
    });
    setEditingProduct(null);
    setShowForm(false);
  };
  const finalFilteredProducts = useMemo(() => {
    const lowSearch = searchTerm.toLowerCase().trim();

    return products.filter((p) => {
      // 1. فلتر البحث
      const matchesSearch = p.name.toLowerCase().includes(lowSearch);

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

  return (
    <div className="space-y-6 animate-fade-in">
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
        <Button onClick={() => setShowForm(true)} size="md">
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
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div className="md:col-span-2 space-y-2 text-right">
                      <label htmlFor="product-select">اختيار التصنيف</label>
                      <div>
                        <select
                          id="product-select"
                          value={formData.itemCategory}
                          required
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              itemCategory: e.target.value,
                            })
                          }
                          className="w-56 h-10 px-3 py-2 bg-white border border-slate-200 rounded-md text-sm ring-offset-white focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 appearance-none cursor-pointer"
                        >
                          <option value="" disabled className="text-slate-500">
                            اختر التصنيف من القائمة
                          </option>
                          {productCategories.map((category) => (
                            <option
                              key={category}
                              value={category}
                              className="py-2"
                            >
                              {category}
                            </option>
                          ))}
                        </select>
                        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </div>
                      </div>
                    </div>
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
                    step="1"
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
                    max="200"
                    min="0"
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
                    step="1"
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
