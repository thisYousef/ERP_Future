import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { Printer } from "lucide-react";
import { printDocument } from "../utils/erp";

export function BarcodeLabel({ value, name }: { value: string; name: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const label = useRef<HTMLDivElement>(null);
  useEffect(() => { if (svg.current) JsBarcode(svg.current, value, { format: "CODE128", height: 45, width: 1.5, fontSize: 13, margin: 10 }); }, [value]);
  return <div className="space-y-2">
    <div ref={label} className="bg-white text-center"><p className="text-sm font-semibold">{name}</p><svg ref={svg} role="img" aria-label={`باركود ${value}`} className="max-w-full" /></div>
    <button type="button" onClick={() => { if (label.current) printDocument(name, label.current); }} className="inline-flex items-center gap-2 text-sm text-blue-700"><Printer size={16} /> طباعة ملصق Code128</button>
  </div>;
}
