"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#faf9f6",
          color: "#111827",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: "420px",
            width: "100%",
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "24px",
            padding: "28px",
            textAlign: "center",
            boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
          }}
        >
          <h1 style={{ fontSize: "20px", fontWeight: 800, margin: "0 0 8px" }}>
            The Kathua Express
          </h1>
          <p style={{ fontSize: "14px", color: "#4b5563", margin: "0 0 20px", lineHeight: 1.5 }}>
            An unexpected error occurred while loading the page.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              background: "#c81e1e",
              color: "#ffffff",
              border: "none",
              borderRadius: "9999px",
              padding: "10px 20px",
              fontSize: "14px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Reload Page
          </button>
        </div>
      </body>
    </html>
  );
}
