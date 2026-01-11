import{r as o,s as i,S as c,j as e,F as D,X as P,f as B}from"./index-KUBLF4k-.js";import{T as S,a as k,d as x,e as s,c as L,b as u}from"./table-B4hzb0MP.js";import{E as O}from"./eye-Bs0RZned.js";import{P as T}from"./printer-Cjstdvnd.js";import{T as z}from"./trash-2-Bd_8rCeV.js";import{S as F}from"./search-CoVwPcXv.js";function K(){const[C,E]=o.useState([]),[q,w]=o.useState(!0),[m,I]=o.useState(""),[n,f]=o.useState(null),[h,p]=o.useState(1),b=10;o.useEffect(()=>{N()},[]),o.useEffect(()=>{p(1)},[m]);const N=async()=>{try{w(!0);const{data:t,error:a}=await i.from("sales_").select("*").order("created_at",{ascending:!1});if(a)throw a;E(t||[])}catch(t){console.error("Error fetching invoices:",t),c.fire("خطأ","فشل جلب قائمة الفواتير: "+t.message,"error")}finally{w(!1)}},$=async t=>{const{value:a}=await c.fire({title:"حذف الفاتورة",html:`
      <div class="text-right p-2">
        <p class="mb-4">رقم الفاتورة: <b>${t.invoice_number}</b></p>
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
    `,icon:"warning",showCancelButton:!0,confirmButtonText:"تأكيد الحذف",cancelButtonText:"إلغاء",input:"radio",inputOptions:{return_stock:"إرجاع للمخزن (مرتجع)",keep_stock:"حذف السجل فقط"},inputValidator:l=>{if(!l)return"يجب اختيار أحد الخيارات!"}});if(a)try{if(c.fire({title:"جاري الحذف...",didOpen:()=>c.showLoading()}),a==="return_stock")for(const r of t.items){const{data:G}=await i.from("products_").select("quantity").eq("id",r.productId).single();await i.from("products_").update({quantity:(G?.quantity||0)+r.quantity}).eq("id",r.productId)}if(t.customer_id){const{data:r}=await i.from("customers_").select("balance").eq("id",t.customer_id).single();await i.from("customers_").update({balance:(r?.balance||0)-t.total}).eq("id",t.customer_id),await i.from("customer_payments").delete().eq("invoice_id",t.id)}const{error:l}=await i.from("sales_").delete().eq("id",t.id);if(l)throw l;c.fire("تم!","تم حذف الفاتورة وتحديث البيانات بناءً على اختيارك","success"),N()}catch(l){c.fire("خطأ",l.message,"error")}},y=t=>{const a=window.open("","_blank");if(!a)return;const l=`
    <!DOCTYPE html>
    <html dir="rtl">
    <head>
      <meta charset="UTF-8">
      <title>فاتورة ${t.invoice_number}</title>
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
        <p>رقم الفاتورة: ${t.invoice_number}</p>
        <p>التاريخ: ${new Date().toLocaleDateString("ar-EG")}</p>
      </div>

      <div style="margin-bottom: 20px;">
        <p><strong>العميل:</strong> ${t.customer_name||"عميل نقدي"}</p>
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
          ${t.items.map(r=>`
            <tr>
              <td>${r.productName}</td>
              <td>${r.quantity}</td>
              <td>${r.price.toLocaleString()} ج.م</td>
              <td>${(r.price*r.quantity).toLocaleString()} ج.م</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      <table class="summary-table">
        
        <tr class="total-row">
          <td>الإجمالي النهائي:</td>
          <td>${t.total.toLocaleString()} جنيه</td>
        </tr>
      </table>

      <div style="margin-top: 50px; text-align: center;" class="no-print">
        <button onclick="window.print()" style="padding: 10px 20px; cursor: pointer;">طباعة الآن</button>
      </div>

      <script>
        window.onload = function() { 
          // window.print(); // فعل هذا السطر إذا أردت فتح نافذة الطباعة تلقائياً
        }
      <\/script>
    </body>
    </html>
  `;a.document.write(l),a.document.close()},d=C.filter(t=>(t.invoice_number||"").toLowerCase().includes(m.toLowerCase())||(t.customer_name||"").toLowerCase().includes(m.toLowerCase()));if(q)return e.jsx("div",{className:"flex items-center justify-center h-64",children:"جاري التحميل..."});const g=h*b,v=g-b,_=d.slice(v,g),j=Math.ceil(d.length/b);return e.jsxs("div",{className:"space-y-6 p-6 bg-[#fafafa] min-h-screen rtl text-right",children:[e.jsxs("div",{className:"flex flex-col gap-1",children:[e.jsxs("h1",{className:"text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-3",children:[e.jsx(D,{className:"h-8 w-8 text-primary"}),"الفواتير"]}),e.jsx("p",{className:"text-muted-foreground text-slate-500",children:"عرض وإدارة جميع فواتير المبيعات المسجلة في النظام."})]}),e.jsx("div",{className:"bg-white rounded-xl border border-slate-200 shadow-sm transition-all focus-within:ring-1 focus-within:ring-slate-300",children:e.jsx("div",{className:"p-4 flex items-center gap-3",children:e.jsxs("div",{className:"relative w-full max-w-md group",children:[e.jsx("input",{type:"text",placeholder:"البحث برقم الفاتورة أو اسم العميل...",value:m,onChange:t=>I(t.target.value),className:"w-full h-10 pr-10 pl-4 bg-white border border-slate-200 rounded-lg text-sm outline-none shadow-sm placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all"}),e.jsx("div",{className:"absolute inset-y-0 left-2 flex items-center pointer-events-none",children:e.jsxs("kbd",{className:"hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 font-mono text-[10px] font-medium text-slate-500 opacity-100",children:[e.jsx("span",{className:"text-xs",children:"⌘"}),"K"]})})]})})}),e.jsxs("div",{className:"bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden",children:[e.jsx("div",{className:"p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center",children:e.jsxs("h3",{className:"font-semibold text-slate-700 text-sm",children:["قائمة الفواتير (",d.length,")"]})}),e.jsxs("div",{className:"overflow-x-auto",children:[e.jsxs(S,{children:[e.jsx(k,{children:e.jsxs(x,{children:[e.jsx(s,{children:"رقم الفاتورة"}),e.jsx(s,{children:"المنتج"}),e.jsx(s,{children:"العميل"}),e.jsx(s,{children:"التاريخ"}),e.jsx(s,{children:"الكمية"}),e.jsx(s,{children:"الإجمالي"}),e.jsx(s,{children:"إجراءات"})]})}),e.jsx(L,{children:_.length>0?_.map(t=>e.jsxs(x,{children:[e.jsxs(s,{children:["#",t.invoice_number]}),e.jsx(s,{children:t.items[0]?.productName||"منتج غير معروف"}),e.jsx(s,{children:t.customer_name==="user"||!t.customer_name?e.jsx("span",{className:"text-slate-400 italic",children:"عميل نقدي"}):t.customer_name}),e.jsx(s,{children:new Date(t.created_at).toLocaleDateString("ar-EG")}),e.jsx(s,{children:e.jsxs("span",{className:"inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600",children:[t.items.reduce((a,l)=>a+l.quantity,0)," ","قطع"]})}),e.jsxs(s,{children:[(t.items.reduce((a,l)=>a+l.price*l.quantity,0)||0).toLocaleString("ar-EG")," ","ج.م"]}),e.jsx(s,{children:e.jsxs("div",{className:"flex items-center justify-center gap-2",children:[e.jsx("button",{onClick:()=>f(t),className:"h-8 w-8 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all",children:e.jsx(O,{className:"h-4 w-4"})}),e.jsx("button",{onClick:()=>y(t),className:"h-8 w-8 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-all",children:e.jsx(T,{className:"h-4 w-4"})}),e.jsx("button",{onClick:()=>$(t),className:"p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors",title:"حذف الفاتورة",children:e.jsx(z,{size:18})})]})})]},t.id)):e.jsx(x,{children:e.jsx(s,{children:e.jsxs("div",{children:[e.jsx(F,{className:"h-10 w-10 opacity-20"}),e.jsx("p",{className:"text-base",children:m?"لا توجد نتائج مطابقة لبحثك":"لا توجد فواتير مسجلة حتى الآن"})]})})})})]}),d.length>b&&e.jsxs("div",{className:"flex items-center justify-between px-6 py-4 bg-slate-50 border-t border-slate-200",children:[e.jsxs("div",{className:"text-sm text-slate-500",children:["عرض من"," ",e.jsx("span",{className:"font-bold",children:v+1})," إلى"," ",e.jsx("span",{className:"font-bold",children:Math.min(g,d.length)})," ","من ",e.jsx("span",{className:"font-bold",children:d.length})," ","فاتورة"]}),e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx("button",{onClick:()=>p(t=>Math.max(1,t-1)),disabled:h===1,className:"p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 transition-colors",children:"السابق"}),e.jsx("div",{className:"flex gap-1",children:[...Array(j)].map((t,a)=>e.jsx("button",{onClick:()=>p(a+1),className:`w-9 h-9 rounded-lg border text-sm font-medium transition-all ${h===a+1?"bg-blue-600 border-blue-600 text-white shadow-sm":"bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"}`,children:a+1},a+1))}),e.jsx("button",{onClick:()=>p(t=>Math.min(j,t+1)),disabled:h===j,className:"p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 transition-colors",children:"التالي"})]})]})]})]}),n&&e.jsx("div",{className:"fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all",children:e.jsxs("div",{className:"bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200",children:[e.jsxs("div",{className:"p-6 border-b border-slate-100 flex items-center justify-between",children:[e.jsxs("div",{children:[e.jsx("h2",{className:"text-xl font-bold text-slate-900",children:"تفاصيل الفاتورة"}),e.jsxs("p",{className:"text-sm text-slate-500 font-mono mt-1",children:["#",n.invoice_number]})]}),e.jsx("button",{onClick:()=>f(null),className:"h-8 w-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors",children:e.jsx(P,{className:"h-5 w-5"})})]}),e.jsxs("div",{className:"p-6 overflow-y-auto space-y-8 text-sm",children:[e.jsxs("div",{className:"grid grid-cols-2 md:grid-cols-4 gap-6 bg-slate-50 p-5 rounded-lg border border-slate-100",children:[e.jsxs("div",{className:"space-y-1",children:[e.jsx("p",{className:"text-slate-500 text-xs font-semibold",children:"اسم العميل"}),e.jsx("p",{className:"font-bold text-slate-900",children:n.customer_name})]}),e.jsxs("div",{className:"space-y-1",children:[e.jsx("p",{className:"text-slate-500 text-xs font-semibold",children:"التاريخ"}),e.jsx("p",{className:"font-bold text-slate-900",children:new Date(n.created_at).toLocaleDateString("ar-EG")})]}),e.jsxs("div",{className:"space-y-1 text-center md:text-right",children:[e.jsx("p",{className:"text-slate-500 text-xs font-semibold",children:"الوقت"}),e.jsx("p",{className:"font-bold text-slate-900 whitespace-nowrap",children:new Date(n.created_at).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"})})]})]}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("h4",{className:"font-bold text-slate-800 flex items-center gap-2",children:[e.jsx(B,{className:"h-4 w-4"})," الأصناف والمنتجات"]}),e.jsx("div",{className:"border border-slate-200 rounded-md overflow-hidden shadow-sm",children:e.jsxs(S,{className:"text-center",children:[e.jsx(k,{children:e.jsxs(x,{children:[e.jsx(u,{children:"المنتج"}),e.jsx(u,{children:"الكمية"}),e.jsx(u,{children:"السعر"}),e.jsx(u,{children:"الاجمالي"})]})}),e.jsxs(L,{children:[n.items.map((t,a)=>e.jsxs(x,{className:"hover:bg-slate-50/50",children:[e.jsx(s,{children:t.productName}),e.jsx(s,{className:"px-4 py-3 text-center font-mono text-slate-600",children:(t.quantity||0).toLocaleString("ar-EG")}),e.jsx(s,{className:"px-4 py-3 text-center text-slate-600",children:(t.price||0).toLocaleString("ar-EG")}),e.jsxs(s,{className:"px-4 py-3 text-left font-bold text-slate-900",children:[((Number(t.price)||0)*(Number(t.quantity)||0)).toLocaleString("ar-EG")," ","ج.م ج.م"]})]},a)),e.jsxs(x,{children:[e.jsx(s,{children:"الإجمالي النهائي"}),e.jsxs(s,{children:[(n.total||0).toLocaleString("ar-EG")," ","ج.م"]})]})]})]})})]})]}),e.jsxs("div",{className:"p-4 border-t border-slate-100 bg-slate-50/30 flex gap-3",children:[e.jsxs("button",{onClick:()=>y(n),className:"flex-1 bg-slate-900 text-white rounded-md py-2.5 font-bold hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-sm shadow-slate-200",children:[e.jsx(T,{className:"h-4 w-4"}),"طباعة الفاتورة"]}),e.jsx("button",{onClick:()=>f(null),className:"px-6 py-2.5 border border-slate-200 text-slate-600 rounded-md font-semibold hover:bg-slate-100 transition-all",children:"إغلاق"})]})]})})]})}export{K as Invoices};
