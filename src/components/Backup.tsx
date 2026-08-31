import { supabase } from "@/utils/supabase/info";
import * as XLSX from "xlsx";

const backupData = async () => {
  try {
    // جلب كافة الجداول الهامة
    const { data: products } = await supabase.from("products_").select("*");
    const { data: sales } = await supabase.from("sales_").select("*");
    const { data: suppliers } = await supabase.from("suppliers_").select("*");

    // إنشاء ملف Excel جديد
    const wb = XLSX.utils.book_new();

    // تحويل كل جدول إلى ورقة (Sheet) داخل الملف
    if (products)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(products),
        "المنتجات"
      );
    if (sales)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(sales),
        "المبيعات"
      );
    if (suppliers)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(suppliers),
        "الموردين"
      );

    // تحميل الملف لجهازك
    XLSX.writeFile(
      wb,
      `Backup_Store_${new Date().toLocaleDateString(undefined, {
        calendar: "gregory",
      })}.xlsx`
    );

    Swal.fire("نجاح", "تم تحميل نسخة احتياطية شاملة بصيغة Excel", "success");
  } catch (error) {
    Swal.fire("خطأ", "فشل تصدير البيانات", "error");
  }
};
