import{r as n,j as t}from"./index-KUBLF4k-.js";const b=n.forwardRef(({variant:s="primary",size:e="md",className:o="",children:r,disabled:a,...l},d)=>{const i="btn inline-flex items-center justify-center rounded-xl font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none",c={primary:"bg-blue-600 text-white hover:from-cyan-600 hover:to-blue-700 focus:ring-cyan-500 shadow-lg shadow-cyan-500/30",secondary:"bg-slate-100 text-slate-700 hover:bg-slate-200 focus:ring-slate-400 border border-slate-200",outline:"border-2 border-cyan-500 text-cyan-600 hover:bg-cyan-50 focus:ring-cyan-500 bg-white",ghost:"text-slate-600 hover:bg-slate-100 focus:ring-slate-400 shadow-none",danger:"bg-red-500 text-white hover:from-red-600 hover:to-rose-700 focus:ring-red-500 shadow-lg shadow-red-500/30",success:"bg-green-600 text-white hover:from-emerald-600 hover:to-green-700 focus:ring-emerald-500 shadow-lg shadow-emerald-500/30"},u={sm:"px-3.5 py-2 text-sm gap-1.5",md:"px-5 py-2.5 text-sm gap-2",lg:"px-6 py-3 text-base gap-2.5"};return t.jsx("button",{ref:d,className:`${i} ${c[s]} ${u[e]} ${o}`,disabled:a,...l,children:r})});b.displayName="Button";const f=n.forwardRef(({label:s,error:e,className:o="",...r},a)=>t.jsxs("div",{className:"w-full",children:[s&&t.jsx("label",{className:"block text-sm font-semibold text-slate-700 mb-2",children:s}),t.jsx("input",{ref:a,className:`
            w-full px-4 py-2.5 text-sm
            border border-slate-200 rounded-xl
            bg-white text-slate-900 placeholder-slate-400
            transition-all duration-200
            focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500
            hover:border-slate-300
            disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed
            ${e?"border-red-500 focus:ring-red-500 focus:border-red-500":""}
            ${o}
          `,...r}),e&&t.jsx("p",{className:"mt-1.5 text-xs text-red-600 font-medium",children:e})]}));f.displayName="Input";export{b as B,f as I};
