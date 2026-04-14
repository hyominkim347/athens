import { useState } from "react";
import { supabase } from "../../lib/supabase";

export function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
    } else {
      onLogin();
    }
    setLoading(false);
  };

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "#f9fafb" }}>
      <form onSubmit={handleLogin} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: 32, width: 360 }}>
        <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Athens</h2>
        <p style={{ margin: "0 0 24px", color: "#6b7280", fontSize: 14 }}>AI Agent Orchestration Platform</p>
        {error && <div style={{ background: "#fef2f2", color: "#991b1b", padding: 8, borderRadius: 6, fontSize: 13, marginBottom: 16 }}>{error}</div>}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 13, color: "#374151", display: "block", marginBottom: 4 }}>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required style={{ width: "100%", border: "1px solid #d1d5db", borderRadius: 6, padding: "8px 12px", fontSize: 14, boxSizing: "border-box" }} />
        </div>
        <div style={{ marginBottom: 24 }}>
          <label style={{ fontSize: 13, color: "#374151", display: "block", marginBottom: 4 }}>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ width: "100%", border: "1px solid #d1d5db", borderRadius: 6, padding: "8px 12px", fontSize: 14, boxSizing: "border-box" }} />
        </div>
        <button type="submit" disabled={loading} style={{ width: "100%", background: "#FF5A50", color: "white", border: "none", borderRadius: 6, padding: "10px", fontSize: 14, cursor: "pointer" }}>
          {loading ? "로그인 중..." : "로그인"}
        </button>
      </form>
    </div>
  );
}
