import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "14px",
        padding: "24px",
        textAlign: "center",
        background: "#070b13",
        color: "#f3f6fb",
      }}
    >
      <h1 style={{ fontSize: "2.25rem", fontWeight: 900, margin: 0 }}>
        404 — Page Not Found
      </h1>
      <p style={{ color: "#8b94a5", margin: 0 }}>
        The page you are looking for does not exist.
      </p>
      <Link
        to="/"
        className="button primary-button"
        style={{ textDecoration: "none", marginTop: "6px" }}
      >
        Back to Home
      </Link>
    </main>
  );
}
