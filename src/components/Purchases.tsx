import { useEffect, useRef, useState } from "react";
import { supabase, fetchAllRows } from "../utils/supabase/info";
import { ShoppingCart, Trash2, Save, PackagePlus, X } from "lucide-react";
import Swal from "sweetalert2";
import { BarcodeScanner } from "./BarcodeScanner";
import { erp, kindLabels, parseSerials } from "../utils/erp";

export function Purchases() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [purchaseItems, setPurchaseItems] = useState<any[]>([]);
  const [serialInput, setSerialInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [retryPending, setRetryPending] = useState(false);
  const pendingPurchase = useRef<Record<string, any> | null>(null);

  // حالات الفاتورة
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [qty, setQty] = useState(1);
  const [costPrice, setCostPrice] = useState(0);
  const [paymentType, setPaymentType] = useState<"cash" | "credit">("cash");

  // حالات إضافة منتج جديد
  const [showProductModal, setShowProductModal] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: "",
    price: "",
    category: "عام",
    kind: "standard",
    barcode: "",
  });
  const existingCategories = Array.from(
    new Set(products.map((p) => p.itemCategory).filter(Boolean))
  );

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [sups, prods] = await Promise.all([fetchAllRows("suppliers_", "*"), fetchAllRows("products_", "*", { orderColumn: "name" })]);
      setSuppliers(sups); setProducts(prods);
    } catch (error: any) { Swal.fire("خطأ", error.message, "error"); }
  };

  // دالة إضافة منتج جديد لقاعدة البيانات أثناء الفاتورة
  const handleAddNewProduct = async (e: React.FormEvent) => {
    e.preventDefault();

    // تأكد أولاً من اختيار المورد في الفاتورة قبل إضافة منتج جديد
    if (!selectedSupplier) {
      Swal.fire(
        "تنبيه",
        "يرجى اختيار المورد أولاً لربط المنتج الجديد به",
        "warning"
      );
      return;
    }

    try {
      const { data, error } = await supabase
        .from("products_")
        .insert([
          {
            name: newProduct.name,
            price: parseFloat(newProduct.price),
            itemCategory: newProduct.category.trim() || "عام",
            quantity: 0,
            cost: 0,
            supplier_id: selectedSupplier, // <--- هذا السطر هو حل المشكلة
            kind: newProduct.kind,
            barcode: newProduct.barcode,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setProducts([...products, data]);
      setSelectedProduct(data.id); // اختياره تلقائياً بعد الإضافة
      setShowProductModal(false);
      setNewProduct({ name: "", price: "", category: "عام", kind: "standard", barcode: "" });
      Swal.fire("تم", "تم تعريف المنتج الجديد بنجاح", "success");
    } catch (err: any) {
      Swal.fire("خطأ", err.message, "error");
    }
  };

  const addItem = () => {
    if (saving || retryPending) return;
    const product = products.find((p) => p.id === selectedProduct);
    if (!product || !Number.isInteger(qty) || qty <= 0) return;
    const numbers = product.kind === "standard" ? [] : parseSerials(serialInput);
    if (product.kind !== "standard" && numbers.length !== qty) { Swal.fire("تنبيه", "أدخل سيريالاً لكل قطعة", "warning"); return; }

    setPurchaseItems([
      ...purchaseItems,
      {
        id: product.id,
        name: product.name,
        quantity: qty,
        cost: costPrice,
        serialNumbers: numbers,
      },
    ]);

    setSelectedProduct("");
    setQty(1);
    setCostPrice(0);
    setSerialInput("");
  };

  const handleSavePurchase = async () => {
    if (saving || !selectedSupplier || purchaseItems.length === 0) return;
    setSaving(true);

    try {
      pendingPurchase.current ??= { action: "purchase", requestId: crypto.randomUUID(), supplierId: selectedSupplier, paymentType, items: purchaseItems };
      await erp(pendingPurchase.current);
      pendingPurchase.current = null; setRetryPending(false);

      Swal.fire(
        "تم!",
        `تم حفظ الفاتورة (${
          paymentType === "cash" ? "نقدي" : "دين"
        }) وتحديث المخزن`,
        "success"
      );
      setPurchaseItems([]);
      loadData();
    } catch (error: any) {
      if (error.status >= 400 && error.status < 500) { pendingPurchase.current = null; setRetryPending(false); }
      else setRetryPending(true);
      Swal.fire("خطأ", error.message, "error");
    } finally { setSaving(false); }
  };

  return (
    <div className="p-6 space-y-6 rtl text-right bg-gray-50 min-h-screen">
      {retryPending && <div role="alert" className="bg-amber-50 text-amber-900 p-4 rounded-lg space-y-3"><p>لم يصل تأكيد الحفظ. أعد تأكيد نفس الفاتورة دون تكرارها.</p><button disabled={saving} onClick={handleSavePurchase} className="bg-blue-600 text-white px-4 py-2 rounded-lg">{saving ? "جاري التأكيد..." : "إعادة تأكيد الحفظ"}</button></div>}
      <fieldset disabled={saving || retryPending} className="border-0 p-0 m-0 min-w-0 space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2 text-blue-700">
        <ShoppingCart /> توريد بضاعة (مشتريات)
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* قسم البيانات الأساسية */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white p-5 rounded-xl border shadow-sm">
            <label className="block text-sm font-bold mb-2">المورد</label>
            <select
              className="w-full p-2 border rounded-lg"
              value={selectedSupplier}
              onChange={(e) => setSelectedSupplier(e.target.value)}
            >
              <option value="">-- اختر مورد --</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white p-5 rounded-xl border shadow-sm space-y-4">
            <div className="flex justify-between items-center">
              <label className="text-sm font-bold">المنتج</label>
              <button
                onClick={() => setShowProductModal(true)}
                className="text-xs flex items-center gap-1 text-blue-600 hover:underline"
              >
                <PackagePlus size={14} /> منتج جديد؟
              </button>
            </div>
            <select
              className="w-full p-2 border rounded-lg"
              value={selectedProduct}
              onChange={(e) => { setSelectedProduct(e.target.value); setSerialInput(""); }}
            >
              <option value="">-- اختر منتج موجود --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (المخزون: {p.quantity})
                </option>
              ))}
            </select>

            {products.find((product) => product.id === selectedProduct)?.kind !== "standard" && selectedProduct && <div className="space-y-2">
              <BarcodeScanner onScan={(code) => setSerialInput((previous) => `${previous}${previous ? "\n" : ""}${code}`)} placeholder="سيريال الجهاز المورّد" />
              <label htmlFor="purchase-serials" className="text-sm">سيريال لكل قطعة — كل سيريال في سطر</label>
              <textarea id="purchase-serials" value={serialInput} onChange={(event) => setSerialInput(event.target.value)} dir="ltr" className="w-full border rounded-lg p-3 font-mono" rows={3} />
            </div>}

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-xs text-gray-500">الكمية الموردة</span>
                <input
                  type="number"
                  className="w-full p-2 border rounded-lg"
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-gray-500">
                  سعر التكلفة (للقطعة)
                </span>
                <input
                  type="number"
                  className="w-full p-2 border rounded-lg"
                  value={costPrice}
                  onChange={(e) => setCostPrice(Number(e.target.value))}
                />
              </div>
            </div>

            <button
              onClick={addItem}
              className="w-full bg-blue-600 text-white p-2 rounded-lg font-bold"
            >
              إضافة للفاتورة
            </button>
          </div>
        </div>

        {/* جدول الأصناف المعروضة */}
        <div className="lg:col-span-2 bg-white rounded-xl border shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-50 border-b font-bold">
            الأصناف المضافة
          </div>
          <div className="flex-1 overflow-y-auto min-h-[300px]">
            <table className="w-full text-right">
              <thead className="bg-slate-100 text-xs">
                <tr>
                  <th className="p-3">المنتج</th>
                  <th className="p-3">الكمية</th>
                  <th className="p-3">التكلفة</th>
                  <th className="p-3">الإجمالي</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {purchaseItems.map((item, idx) => (
                  <tr key={idx} className="border-b text-sm">
                    <td className="p-3 font-bold">{item.name}<p dir="ltr" className="font-mono text-xs text-slate-500">{item.serialNumbers?.join(" / ")}</p></td>
                    <td className="p-3">{item.quantity}</td>
                    <td className="p-3">{item.cost.toLocaleString()}</td>
                    <td className="p-3 font-bold text-blue-600">
                      {(item.cost * item.quantity).toLocaleString()}
                    </td>
                    <td className="p-3">
                      <Trash2
                        size={16}
                        className="text-red-400 cursor-pointer"
                        onClick={() =>
                          setPurchaseItems(
                            purchaseItems.filter((_, i) => i !== idx)
                          )
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-white p-5 rounded-xl border shadow-sm space-y-3">
            <label className="block text-sm font-bold">طريقة الدفع</label>
            <div className="flex gap-4">
              <button
                onClick={() => setPaymentType("cash")}
                className={`flex-1 p-2 rounded-lg border font-bold transition-all ${
                  paymentType === "cash"
                    ? "bg-green-100 border-green-600 text-green-700"
                    : "bg-gray-50"
                }`}
              >
                نقدي (تم الدفع)
              </button>
              <button
                onClick={() => setPaymentType("credit")}
                className={`flex-1 p-2 rounded-lg border font-bold transition-all ${
                  paymentType === "credit"
                    ? "bg-red-100 border-red-600 text-red-700"
                    : "bg-gray-50"
                }`}
              >
                آجل (دين)
              </button>
            </div>
          </div>
          <div className="p-4 bg-blue-50 flex justify-between items-center">
            <span className="font-bold text-lg">
              إجمالي الفاتورة:{" "}
              {purchaseItems
                .reduce((sum, i) => sum + i.cost * i.quantity, 0)
                .toLocaleString()}{" "}
              ج.م
            </span>
            <button
              onClick={handleSavePurchase}
              className="bg-blue-600 text-white px-8 py-2 rounded-lg font-bold flex items-center gap-2"
            >
              <Save size={18} /> {saving ? "جاري الحفظ..." : "حفظ وتوريد"}
            </button>
          </div>
        </div>
      </div>

      {/* نافذة إضافة منتج جديد (Modal) */}
      {showProductModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl animate-in zoom-in duration-200">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50 rounded-t-2xl">
              <h3 className="font-bold text-blue-700 flex items-center gap-2">
                <PackagePlus /> تعريف منتج جديد
              </h3>
              <X
                className="cursor-pointer text-gray-400"
                onClick={() => setShowProductModal(false)}
              />
            </div>
            <form onSubmit={handleAddNewProduct} className="p-6 space-y-4">
              <label className="block space-y-2"><span>نوع المنتج</span><select value={newProduct.kind} onChange={(event) => setNewProduct({ ...newProduct, kind: event.target.value })} className="w-full border rounded-lg p-2">{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label className="block space-y-2"><span>باركود الشركة (اختياري)</span><input value={newProduct.barcode} onChange={(event) => setNewProduct({ ...newProduct, barcode: event.target.value })} dir="ltr" className="w-full border rounded-lg p-2" placeholder="يُنشأ Code128 داخلي تلقائياً" /></label>
              <div>
                <label className="block text-sm font-medium mb-1">
                  اسم المنتج
                </label>
                <input
                  type="text"
                  className="w-full p-2 border rounded-lg"
                  required
                  value={newProduct.name}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, name: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  سعر البيع (للجمهور)
                </label>
                <input
                  type="number"
                  className="w-full p-2 border rounded-lg"
                  required
                  value={newProduct.price}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, price: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  التصنيف
                </label>
                <input
                  type="text"
                  list="purchase-categories-list"
                  autoComplete="off"
                  className="w-full p-2 border rounded-lg bg-white"
                  placeholder="اكتب تصنيفاً جديداً أو اختر من القائمة"
                  value={newProduct.category}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, category: e.target.value })
                  }
                />
                <datalist id="purchase-categories-list">
                  {Array.from(new Set(["عام", ...existingCategories])).map(
                    (cat) => (
                      <option key={cat} value={cat} />
                    )
                  )}
                </datalist>
              </div>
              <button
                type="submit"
                className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold shadow-lg shadow-blue-200"
              >
                إضافة المنتج للقائمة
              </button>
            </form>
          </div>
        </div>
      )}
      </fieldset>
    </div>
  );
}
