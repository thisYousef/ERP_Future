import { useEffect, useId, useRef, useState } from "react";
import { Camera, ScanBarcode, X } from "lucide-react";
import type { Html5Qrcode } from "html5-qrcode";

export function BarcodeScanner({ onScan, placeholder = "امسح الباركود أو السيريال ثم Enter", autoFocus = false }: {
  onScan: (code: string) => Promise<void> | void; placeholder?: string; autoFocus?: boolean;
}) {
  const [value, setValue] = useState("");
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const id = `scanner-${useId().replaceAll(":", "")}`;
  const scanning = useRef(false);

  async function submit(code: string) {
    if (!code.trim() || scanning.current) return;
    scanning.current = true; setBusy(true); setError("");
    try { await onScanRef.current(code.trim()); setValue(""); }
    catch (error: any) { setError(error.message || "تعذر قراءة الباركود"); }
    finally {
      scanning.current = false; setBusy(false);
      requestAnimationFrame(() => { input.current?.focus(); input.current?.select(); });
    }
  }

  useEffect(() => {
    if (!camera) return;
    let scanner: Html5Qrcode | undefined;
    let disposed = false;
    let detected = false;
    async function start() {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (disposed) return;
        scanner = new Html5Qrcode(id, { formatsToSupport: [Html5QrcodeSupportedFormats.CODE_128, Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.EAN_8, Html5QrcodeSupportedFormats.UPC_A, Html5QrcodeSupportedFormats.UPC_E, Html5QrcodeSupportedFormats.CODE_39, Html5QrcodeSupportedFormats.QR_CODE], verbose: false });
        await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: (width, height) => ({ width: Math.min(300, Math.floor(width * 0.85)), height: Math.min(180, Math.floor(height * 0.6)) }) }, (code) => {
          if (detected || disposed) return;
          detected = true;
          setCamera(false);
          void submit(code);
        }, () => {});
        if (disposed && scanner.isScanning) await scanner.stop();
      } catch {
        if (!disposed) { setError("تعذر فتح الكاميرا. استخدم HTTPS واسمح بالوصول للكاميرا، أو استخدم القارئ/الإدخال اليدوي."); setCamera(false); }
      }
    }
    void start();
    return () => {
      disposed = true;
      if (scanner?.isScanning) void scanner.stop().then(() => scanner?.clear()).catch(() => {});
    };
  }, [camera, id]);

  return <div className="space-y-2">
    <label htmlFor={`${id}-input`} className="text-sm font-semibold flex items-center gap-2"><ScanBarcode size={18} /> الباركود / السيريال</label>
    <div className="flex gap-2">
      <input id={`${id}-input`} ref={input} autoFocus={autoFocus} value={value} onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void submit(value); } }}
        placeholder={placeholder} autoComplete="off" dir="ltr" aria-busy={busy}
        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-3 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500" />
      <button type="button" disabled={busy} onClick={() => void submit(value)} className="rounded-lg bg-blue-600 text-white px-4 disabled:opacity-50">إضافة</button>
      <button type="button" disabled={busy} aria-label="مسح بكاميرا الهاتف" onClick={() => { setError(""); setCamera(true); }} className="rounded-lg border bg-white px-3 disabled:opacity-50"><Camera size={22} /></button>
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {camera && <div className="fixed inset-0 bg-slate-900/70 z-[70] grid place-items-center p-4">
      <section role="dialog" aria-modal="true" aria-label="مسح الباركود بالكاميرا" className="bg-white rounded-2xl p-5 w-full max-w-lg space-y-4">
        <div className="flex items-center justify-between"><h2 className="font-bold">وجّه الكاميرا نحو الباركود</h2><button type="button" aria-label="إغلاق الكاميرا" onClick={() => { setCamera(false); input.current?.focus(); }}><X /></button></div>
        <div id={id} className="overflow-hidden rounded-lg min-h-48" />
        <p className="text-sm text-slate-600">تُضاف قراءة واحدة ثم يعود التركيز لحقل المسح.</p>
      </section>
    </div>}
  </div>;
}
