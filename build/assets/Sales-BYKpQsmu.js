import{r as n,s as i,j as e,d as oe,C,a as q,e as _,F as ce,b as $,S as P}from"./index-KUBLF4k-.js";import{I as V,B as N}from"./input-bsazPU1A.js";import{T as ie,a as de,d as T,b as h,c as me,e as p}from"./table-B4hzb0MP.js";import{T as ue}from"./trash-2-Bd_8rCeV.js";import{P as xe}from"./plus-DSRUUCsY.js";import{S as pe}from"./save-Ccm4p3_Y.js";import{P as he}from"./printer-Cjstdvnd.js";function we(){const[x,G]=n.useState([]),[r,g]=n.useState([]),[v,b]=n.useState(""),[L,y]=n.useState("1"),[k,R]=n.useState(""),[D,U]=n.useState(""),[w,M]=n.useState("all"),[f,E]=n.useState("0"),[Q,F]=n.useState(!1),[d,B]=n.useState(""),[O,W]=n.useState([]);n.useEffect(()=>{z(),S(),J()},[]);const Y=()=>{g([]),b(""),y("1"),R(""),B(""),E("0"),S()},z=async()=>{try{const{data:t,error:s}=await i.from("products_").select("*").gt("quantity",0).order("name",{ascending:!0});if(s)throw s;G(t||[])}catch(t){console.error("Error fetching products:",t)}},J=async()=>{const{data:t,error:s}=await i.from("customers_").select("id, name").order("name",{ascending:!0});!s&&t&&W(t)},S=async()=>{try{const{data:t}=await i.from("sales_").select("invoice_number").order("created_at",{ascending:!1}).limit(1).maybeSingle();let s=1;if(t?.invoice_number){const m=t.invoice_number.split("-"),l=parseInt(m[m.length-1]);isNaN(l)||(s=l+1)}const a=`INV-${new Date().toISOString().split("T")[0].replace(/-/g,"")}-${String(s).padStart(5,"0")}`;return U(a),a}catch(t){console.error("Error generating invoice number:",t)}},K=["all",...new Set(x.map(t=>t.itemCategory).filter(Boolean))],X=w==="all"?x:x.filter(t=>t.itemCategory===w),Z=()=>{const t=x.find(a=>a.id===v);if(!t)return;const s=parseInt(L);if(s<=0||s>t.quantity){P.fire({icon:"error",title:"معذرة...",text:"الكمية غير كافيه!"});return}const o=r.find(a=>a.productId===t.id);g(o?r.map(a=>a.productId===t.id?{...a,quantity:a.quantity+s}:a):[...r,{productId:t.id,productName:t.name,quantity:s,price:t.price}]),b(""),y("1")},ee=t=>{g(r.filter(s=>s.productId!==t))},I=()=>{const t=r.reduce((o,a)=>o+a.price*a.quantity,0),s=parseFloat(f)||0;return Math.max(0,t-s)},te=async t=>{if(t.preventDefault(),r.length!==0){F(!0);try{const s=await S(),o=I(),a=r.reduce((c,u)=>{const le=x.find(ne=>ne.id===u.productId)?.cost||0;return c+(u.price-le)*u.quantity},0),m=O.find(c=>c.id===d),l=m?m.name:k||"عميل نقدي",j={invoice_number:s,customer_name:l,profit:a,items:r,customer_id:d||null,total:o,discount:parseFloat(f)||0},{data:ae,error:A}=await i.from("sales_").insert([j]).select().single();if(A)throw A;if(d){const{error:c}=await i.from("customer_payments").insert([{customer_id:d,invoice_id:ae.id,amount:o,type:"دين",description:`فاتورة مبيعات رقم ${s}`}]);if(c)throw c;const{data:u}=await i.from("customers_").select("balance").eq("id",d).single();await i.from("customers_").update({balance:(u?.balance||0)+o}).eq("id",d)}const re=r.map(c=>{const u=x.find(H=>H.id===c.productId);return i.from("products_").update({quantity:(u?.quantity||0)-c.quantity}).eq("id",c.productId)});await Promise.all(re),P.fire("تم!",`حفظت الفاتورة رقم ${s} بنجاح`,"success"),Y(),z()}catch(s){P.fire("خطأ",s.message,"error")}finally{F(!1)}}},se=t=>{const s=window.open("","_blank");if(!s)return;const o=t.items.reduce((l,j)=>l+j.price*j.quantity,0),a=t.discount||0,m=`
    <!DOCTYPE html>
    <html dir="rtl">
    <head>
      <meta charset="UTF-8">
      <title>فاتورة ${t.invoiceNumber}</title>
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
        <p>رقم الفاتورة: ${t.invoiceNumber}</p>
        <p>التاريخ: ${new Date().toLocaleDateString("ar-EG")}</p>
      </div>

      <div style="margin-bottom: 20px;">
        <p><strong>العميل:</strong> ${t.customerName||"عميل نقدي"}</p>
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
          ${t.items.map(l=>`
            <tr>
              <td>${l.productName}</td>
              <td>${l.quantity}</td>
              <td>${l.price.toLocaleString()} ج.م</td>
              <td>${(l.price*l.quantity).toLocaleString()} ج.م</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      <table class="summary-table">
        <tr>
          <td>المجموع الفرعي:</td>
          <td>${o.toLocaleString()} جنيه</td>
        </tr>
        ${a>0?`
        <tr class="discount-row">
          <td>الخصم:</td>
          <td>- ${a.toLocaleString()} جنيه</td>
        </tr>
        `:""}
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
  `;s.document.write(m),s.document.close()};return e.jsxs("div",{className:"space-y-6 p-2 rtl text-right",dir:"rtl",children:[e.jsxs("div",{className:"flex flex-col gap-1",children:[e.jsxs("h1",{className:"text-2xl font-bold flex items-center gap-2",children:[e.jsx(oe,{className:"h-7 w-7 text-primary"}),"نقطة البيع"]}),e.jsx("p",{className:"text-muted-foreground text-sm",children:"إنشاء عمليات بيع جديدة وإصدار الفواتير الفورية"})]}),e.jsxs("div",{className:"grid grid-cols-1 lg:grid-cols-3 gap-6",children:[e.jsxs("div",{className:"lg:col-span-2 space-y-6",children:[e.jsxs(C,{children:[e.jsx(q,{children:e.jsxs(_,{className:"text-lg flex items-center gap-2",children:[e.jsx(ce,{className:"h-5 w-5 text-muted-foreground"}),"بيانات الفاتورة والمنتج"]})}),e.jsxs($,{className:"space-y-6",children:[e.jsxs("div",{className:"grid grid-cols-1 md:grid-cols-2 gap-4",children:[e.jsxs("div",{className:"space-y-2",children:[e.jsx("label",{children:"رقم الفاتورة"}),e.jsx(V,{value:D||"جاري التحميل...",readOnly:!0,className:"bg-muted font-mono"})]}),e.jsxs("div",{className:"space-y-2",children:[e.jsx("label",{className:"text-sm font-medium",children:"اختيار العميل"}),e.jsxs("select",{value:d,onChange:t=>B(t.target.value),className:"w-full p-2 border rounded-lg bg-white",children:[e.jsx("option",{value:"",children:"-- عميل نقدي --"}),O.map(t=>e.jsx("option",{value:t.id,children:t.name},t.id))]})]})]}),e.jsxs("div",{className:"grid grid-cols-1 md:grid-cols-2 gap-4",children:[e.jsxs("div",{children:[e.jsx("label",{className:"text-sm font-bold text-slate-600",children:"تصفية حسب الفئة"}),e.jsx("div",{className:"relative",children:e.jsxs("select",{value:w,onChange:t=>{M(t.target.value),b("")},className:"w-full h-11 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl",children:[e.jsx("option",{value:"all",children:"كل الفئات"}),K.map(t=>t!=="all"&&e.jsx("option",{value:t,children:t},t))]})})]}),e.jsxs("div",{children:[e.jsx("label",{htmlFor:"product-select",className:"text-sm font-bold text-slate-600",children:"اختيار المنتج"}),e.jsx("div",{className:"relative",children:e.jsxs("select",{id:"product-select",value:v,onChange:t=>b(t.target.value),className:"w-full h-11 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 transition-all outline-none appearance-none cursor-pointer",children:[e.jsx("option",{value:"",disabled:!0,children:"اختر المنتج..."}),X.map(t=>e.jsxs("option",{value:t.id.toString(),children:[t.name," (",t.price.toLocaleString()," جنيه)"]},t.id))]})})]})]})]})]}),e.jsxs(C,{children:[e.jsx(q,{className:"pb-3",children:e.jsxs(_,{className:"text-lg font-semibold",children:["المنتجات المضافة (",r.length,")"]})}),e.jsx($,{children:e.jsx("div",{className:"rounded-md border overflow-hidden",children:e.jsxs(ie,{children:[e.jsx(de,{className:"bg-muted/50",children:e.jsxs(T,{children:[e.jsx(h,{className:"text-right",children:"المنتج"}),e.jsx(h,{className:"text-center",children:"الكمية"}),e.jsx(h,{className:"text-center",children:"السعر"}),e.jsx(h,{className:"text-center",children:"الإجمالي"}),e.jsx(h,{className:"text-left w-12"})]})}),e.jsx(me,{children:r.length===0?e.jsx(T,{children:e.jsx(p,{className:"h-32 text-center text-muted-foreground",children:"لا توجد منتجات في السلة حالياً"})}):r.map(t=>e.jsxs(T,{className:"hover:bg-muted/30 transition-colors",children:[e.jsx(p,{className:"font-medium",children:t.productName}),e.jsx(p,{className:"text-center",children:t.quantity}),e.jsxs(p,{className:"text-center",children:[t.price.toLocaleString()," جنيه"]}),e.jsxs(p,{className:"text-center font-bold text-emerald-600",children:[(t.price*t.quantity).toLocaleString()," جنيه"]}),e.jsx(p,{children:e.jsx(N,{variant:"ghost",onClick:()=>ee(t.productId),className:"h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive",children:e.jsx(ue,{className:"h-4 w-4"})})})]},t.productId))})]})})})]})]}),e.jsx("div",{className:"lg:col-span-1",children:e.jsxs(C,{className:"sticky top-6 border-2 border-primary/10 shadow-md",children:[e.jsx(q,{className:"bg-muted/30",children:e.jsx(_,{className:"text-xl",children:"ملخص الحساب"})}),e.jsxs($,{className:"pt-6 space-y-6",children:[e.jsxs("div",{className:"space-y-4",children:[e.jsxs("div",{className:"flex justify-between items-center text-sm",children:[e.jsx("span",{className:"text-muted-foreground",children:"عدد الأصناف"}),e.jsxs("span",{className:"font-semibold",children:[r.length," منتجات"]})]}),e.jsxs("div",{className:"flex justify-between items-center text-sm",children:[e.jsx("span",{className:"text-muted-foreground",children:"إجمالي القطع"}),e.jsxs("span",{className:"font-semibold",children:[r.reduce((t,s)=>t+Number(s.quantity),0)," ","قطعة"]})]}),e.jsxs("div",{className:"space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-100",children:[e.jsxs("div",{className:"flex justify-between text-sm text-slate-600 font-bold",children:[e.jsx("span",{children:"المجموع الفرعي:"}),e.jsxs("span",{children:[r.reduce((t,s)=>t+s.price*s.quantity,0).toLocaleString()," ","جنيه"]})]}),e.jsxs("div",{className:"flex justify-between items-center",children:[e.jsx("span",{className:"text-sm font-bold text-slate-600",children:"الخصم (جنيه):"}),e.jsx("input",{type:"number",value:f,onChange:t=>E(t.target.value),className:"w-24 h-9 text-center border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none font-bold text-red-600",placeholder:"0"})]}),e.jsx("div",{className:"border-t border-dashed border-slate-300 my-2"}),e.jsxs("div",{className:"flex justify-between items-center",children:[e.jsx("span",{className:"text-lg font-black text-slate-800",children:"الإجمالي:"}),e.jsxs("span",{className:"text-2xl font-black text-blue-600",children:[I().toLocaleString()," جنيه"]})]})]})]}),e.jsxs("div",{className:"grid grid-cols-1 md:grid-cols-3 gap-4 items-end pt-4 border-t border-dashed",children:[e.jsxs("div",{className:"space-y-2",children:[e.jsx("label",{className:"text-sm font-bold text-slate-600",children:"الكمية المطلوبة"}),e.jsx(V,{type:"number",min:"1",value:L,onChange:t=>y(t.target.value),className:"h-11 text-center font-bold text-lg"})]}),e.jsx("div",{className:"md:col-span-2",children:e.jsxs(N,{onClick:Z,disabled:!v,className:"w-full h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg shadow-blue-200 flex items-center justify-center gap-2 transition-all active:scale-95",children:[e.jsx(xe,{className:"h-5 w-5"}),"إضافة المنتج للسلة"]})})]}),e.jsxs("div",{className:"flex flex-col gap-3 pt-4",children:[e.jsxs(N,{size:"lg",className:"w-full h-12 text-lg font-bold gap-2 shadow-lg shadow-primary/20",disabled:r.length===0,onClick:te,children:[e.jsx(pe,{className:"h-5 w-5"}),Q?"جاري الحفظ...":"حفظ الفاتورة"]}),e.jsxs(N,{variant:"outline",size:"lg",className:"w-full h-12 gap-2",disabled:r.length===0,onClick:()=>{const t={invoiceNumber:D,customerName:k||"عميل",items:r,discount:parseFloat(f||"0"),total:I(),createdAt:new Date().toISOString()};se(t)},children:[e.jsx(he,{className:"h-5 w-5"}),"طباعة PDF / معاينة"]})]})]})]})})]})]})}export{we as Sales};
