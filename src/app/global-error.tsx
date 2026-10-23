"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, background: "#f8fafc", color: "#0f172a", fontFamily: "Arial, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
          <section role="alert" aria-live="assertive" style={{ width: "100%", maxWidth: 520, boxSizing: "border-box", padding: 32, border: "1px solid #e2e8f0", borderRadius: 20, background: "white", textAlign: "center" }}>
            <h1 style={{ margin: 0, fontSize: 26 }}>تعذر تشغيل الصفحة الآن</h1>
            <p style={{ margin: "14px 0 24px", lineHeight: 1.8, color: "#475569" }}>
              حاول تحديث الصفحة. إذا استمرت المشكلة، ارجع بعد قليل وجرّب مرة ثانية.
            </p>
            <button type="button" onClick={reset} style={{ minHeight: 44, padding: "10px 22px", border: 0, borderRadius: 12, background: "#0f766e", color: "white", fontWeight: 700, cursor: "pointer" }}>
              حاول مرة ثانية
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
