import { useState, useEffect, useCallback } from "react";

// ============================================================
// SENTINEL GRC — Connected to Backend API
// ============================================================

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

const SEVERITY_COLORS = {
  Critical: "#ef4444",
  High: "#f97316",
  Medium: "#f59e0b",
  Low: "#22c55e",
};

const STATUS_COLORS = {
  Compliant: "#22c55e",
  "In Review": "#f59e0b",
  "Non-Compliant": "#ef4444",
};

const QUICK_PROMPTS = [
  "Run a gap analysis for our active frameworks",
  "Draft an Incident Response policy",
  "Suggest a remediation plan for our top risk",
  "Give me an audit-readiness checklist",
  "Summarize RBI Cyber Security requirements",
];

const REPORTS = [
  { name: "Executive Summary", gated: null },
  { name: "Gap Analysis Report", gated: null },
  { name: "Risk Register Report", gated: null },
  { name: "Evidence Summary Report", gated: null },
  { name: "SOC 2 Readiness Report", gated: "SOC2" },
  { name: "ISO 27001 Readiness Report", gated: "ISO" },
  { name: "DPDP Compliance Report", gated: "DPDP" },
  { name: "RBI Cyber Security Report", gated: "RBI" },
];

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "frameworks", label: "Frameworks" },
  { key: "controls", label: "Controls" },
  { key: "risks", label: "Risk Register" },
  { key: "evidence", label: "Evidence Tracker" },
  { key: "ai", label: "AI Co-Pilot" },
  { key: "reports", label: "Reports" },
];

// ============================================================
// API Helper
// ============================================================
function useApi(token) {
  return useCallback(
    async (path, options = {}) => {
      const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options.headers,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Request failed");
      return data;
    },
    [token]
  );
}

// ============================================================
// Root App
// ============================================================
export default function App() {
  const [token, setToken] = useState(localStorage.getItem("sentinel_token") || null);
  const [user, setUser] = useState(null);

  function handleAuthSuccess(newToken, newUser) {
    localStorage.setItem("sentinel_token", newToken);
    setToken(newToken);
    setUser(newUser);
  }

  function handleLogout() {
    localStorage.removeItem("sentinel_token");
    setToken(null);
    setUser(null);
  }

  if (!token) {
    return <AuthScreen onSuccess={handleAuthSuccess} />;
  }

  return <Dashboard token={token} user={user} onLogout={handleLogout} />;
}

// ============================================================
// Auth Screen (Login / Signup)
// ============================================================
function AuthScreen({ onSuccess }) {
  const [mode, setMode] = useState("login");
  const [companyName, setCompanyName] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const api = useApi(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body =
        mode === "login"
          ? { email, password }
          : { companyName, name, email, password };
      const data = await api(path, { method: "POST", body: JSON.stringify(body) });
      onSuccess(data.token, data.user);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.authWrapper}>
      <div style={styles.authCard}>
        <div style={styles.logo}>
          <div style={styles.logoMark}>S</div>
          <span style={{ ...styles.logoText, color: "#0f172a" }}>SENTINEL GRC</span>
        </div>
        <h2 style={{ marginBottom: 4 }}>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
        <p style={{ color: "#64748b", marginTop: 0, marginBottom: 20, fontSize: 14 }}>
          {mode === "login" ? "Log in to your compliance dashboard" : "Set up your company workspace"}
        </p>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <>
              <label style={styles.label}>Company Name</label>
              <input
                style={styles.input}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
              />
              <label style={styles.label}>Your Name</label>
              <input style={styles.input} value={name} onChange={(e) => setName(e.target.value)} />
            </>
          )}
          <label style={styles.label}>Email</label>
          <input
            type="email"
            style={styles.input}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label style={styles.label}>Password</label>
          <input
            type="password"
            style={styles.input}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
          />

          {error && <div style={styles.errorBox}>{error}</div>}

          <button type="submit" style={{ ...styles.primaryBtn, width: "100%", marginTop: 8 }} disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? "Log In" : "Create Account"}
          </button>
        </form>

        <p style={{ textAlign: "center", marginTop: 16, fontSize: 13, color: "#64748b" }}>
          {mode === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
          <button
            style={styles.linkBtn}
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "Sign up" : "Log in"}
          </button>
        </p>
      </div>
    </div>
  );
}

// ============================================================
// Main Dashboard (after login)
// ============================================================
function Dashboard({ token, user, onLogout }) {
  const api = useApi(token);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [frameworks, setFrameworks] = useState([]);
  const [controls, setControls] = useState([]);
  const [risks, setRisks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showAddModal, setShowAddModal] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: "assistant", text: "Hi! I'm your GRC AI Co-Pilot. Ask me about gap analysis, policy drafts, or remediation plans." },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [fw, ctrl, rk] = await Promise.all([
        api("/api/frameworks"),
        api("/api/controls"),
        api("/api/risks"),
      ]);
      setFrameworks(fw);
      setControls(ctrl);
      setRisks(rk);
    } catch (err) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  const compliantCount = controls.filter((c) => c.status === "Compliant").length;
  const inReviewCount = controls.filter((c) => c.status === "In Review").length;
  const nonCompliantCount = controls.filter((c) => c.status === "Non-Compliant").length;
  const complianceScore = controls.length ? Math.round((compliantCount / controls.length) * 100) : 0;
  const activeFrameworksCount = frameworks.filter((f) => f.active).length;
  const openRisksCount = risks.filter((r) => r.status === "Open").length;

  async function toggleFramework(id) {
    try {
      const updated = await api(`/api/frameworks/${id}/toggle`, { method: "PATCH" });
      setFrameworks((prev) => prev.map((f) => (f.id === id ? updated : f)));
    } catch (err) {
      alert(err.message);
    }
  }

  async function updateControlStatus(id, status) {
    try {
      const updated = await api(`/api/controls/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setControls((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch (err) {
      alert(err.message);
    }
  }

  async function toggleEvidence(id) {
    try {
      const updated = await api(`/api/controls/${id}/evidence`, { method: "PATCH" });
      setControls((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch (err) {
      alert(err.message);
    }
  }

  async function addControl(payload) {
    try {
      const created = await api("/api/controls", { method: "POST", body: JSON.stringify(payload) });
      setControls((prev) => [...prev, created]);
      setShowAddModal(false);
    } catch (err) {
      alert(err.message);
    }
  }

  async function sendAI(promptText) {
    const text = promptText ?? chatInput;
    if (!text.trim()) return;

    setChatMessages((prev) => [...prev, { role: "user", text }]);
    setChatInput("");
    setChatLoading(true);

    const contextSummary = `Active frameworks: ${frameworks
      .filter((f) => f.active)
      .map((f) => f.name)
      .join(", ")}. Compliance score: ${complianceScore}%. Non-compliant controls: ${controls
      .filter((c) => c.status === "Non-Compliant")
      .map((c) => c.code)
      .join(", ") || "none"}. Open risks: ${openRisksCount}.`;

    try {
      const data = await api("/api/ai/message", {
        method: "POST",
        body: JSON.stringify({ message: text, contextSummary }),
      });
      setChatMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", text: "⚠️ " + (err.message || "Something went wrong reaching the AI service.") },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  const filteredControls = controls.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.owner || "").toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "All" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return <div style={styles.centerScreen}>Loading your workspace...</div>;
  }

  if (error) {
    return (
      <div style={styles.centerScreen}>
        <div>
          <p style={{ color: "#ef4444" }}>{error}</p>
          <button style={styles.primaryBtn} onClick={loadAll}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.app}>
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} user={user} onLogout={onLogout} />
      <main style={styles.main}>
        <Topbar complianceScore={complianceScore} />
        <div style={styles.content}>
          {activeTab === "dashboard" && (
            <DashboardTab
              complianceScore={complianceScore}
              compliantCount={compliantCount}
              inReviewCount={inReviewCount}
              nonCompliantCount={nonCompliantCount}
              openRisksCount={openRisksCount}
              activeFrameworksCount={activeFrameworksCount}
              controls={controls}
              risks={risks}
              setActiveTab={setActiveTab}
            />
          )}
          {activeTab === "frameworks" && (
            <Frameworks frameworks={frameworks} toggleFramework={toggleFramework} controls={controls} />
          )}
          {activeTab === "controls" && (
            <Controls
              controls={filteredControls}
              search={search}
              setSearch={setSearch}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              updateControlStatus={updateControlStatus}
              setShowAddModal={setShowAddModal}
            />
          )}
          {activeTab === "risks" && (
            <RiskRegister risks={risks} setActiveTab={setActiveTab} sendAI={sendAI} />
          )}
          {activeTab === "evidence" && (
            <EvidenceTracker controls={controls} toggleEvidence={toggleEvidence} api={api} setControls={setControls} />
          )}
          {activeTab === "ai" && (
            <AICoPilot
              messages={chatMessages}
              input={chatInput}
              setInput={setChatInput}
              onSend={() => sendAI()}
              onQuickPrompt={sendAI}
              loading={chatLoading}
            />
          )}
          {activeTab === "reports" && <Reports frameworks={frameworks} />}
        </div>
      </main>
      {showAddModal && (
        <AddControlModal
          frameworks={frameworks}
          onAdd={addControl}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  );
}

// ============================================================
// Sidebar
// ============================================================
function Sidebar({ activeTab, setActiveTab, user, onLogout }) {
  return (
    <aside style={styles.sidebar}>
      <div style={styles.logo}>
        <div style={styles.logoMark}>S</div>
        <span style={styles.logoText}>SENTINEL GRC</span>
      </div>
      <nav style={styles.nav}>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            onClick={() => setActiveTab(item.key)}
            style={{
              ...styles.navItem,
              ...(activeTab === item.key ? styles.navItemActive : {}),
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <div style={styles.sidebarFooter}>
        <div style={styles.userBadge}>👤</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {user?.name || "Admin"}
          </div>
          <div style={{ fontSize: 11, color: "#94a3b8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {user?.email}
          </div>
        </div>
        <button onClick={onLogout} style={styles.logoutBtn} title="Log out">⏻</button>
      </div>
    </aside>
  );
}

// ============================================================
// Topbar
// ============================================================
function Topbar({ complianceScore }) {
  return (
    <header style={styles.topbar}>
      <input style={styles.searchBar} placeholder="Search controls, risks, evidence..." />
      <div style={styles.scoreBadge}>
        <span style={{ fontSize: 12, color: "#64748b" }}>Compliance Score</span>
        <span style={{ fontWeight: 700, fontSize: 16, color: scoreColor(complianceScore) }}>
          {complianceScore}%
        </span>
      </div>
    </header>
  );
}

function scoreColor(score) {
  if (score >= 70) return "#22c55e";
  if (score >= 50) return "#f59e0b";
  return "#ef4444";
}

// ============================================================
// Dashboard Tab
// ============================================================
function DashboardTab({
  complianceScore,
  compliantCount,
  inReviewCount,
  nonCompliantCount,
  openRisksCount,
  activeFrameworksCount,
  controls,
  risks,
  setActiveTab,
}) {
  const needsAttention = controls.filter((c) => c.status !== "Compliant").slice(0, 5);
  const topRisks = risks.slice(0, 4);

  return (
    <div>
      <h1 style={styles.pageTitle}>Dashboard</h1>
      <div style={styles.statGrid}>
        <StatCard label="Compliant" value={compliantCount} color="#22c55e" />
        <StatCard label="In Review" value={inReviewCount} color="#f59e0b" />
        <StatCard label="Non-Compliant" value={nonCompliantCount} color="#ef4444" />
        <StatCard label="Open Risks" value={openRisksCount} color="#8b5cf6" />
        <StatCard label="Active Frameworks" value={activeFrameworksCount} color="#3b82f6" />
      </div>

      <div style={styles.card}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontWeight: 600 }}>Overall Compliance</span>
          <span style={{ fontWeight: 700, color: scoreColor(complianceScore) }}>{complianceScore}%</span>
        </div>
        <div style={styles.progressTrack}>
          <div
            style={{ ...styles.progressFill, width: `${complianceScore}%`, background: scoreColor(complianceScore) }}
          />
        </div>
      </div>

      <div style={styles.twoCol}>
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Controls Needing Attention</h3>
          {needsAttention.length === 0 && <p style={{ color: "#64748b", fontSize: 13 }}>All controls compliant 🎉</p>}
          {needsAttention.map((c) => (
            <div key={c.id} style={styles.listRow}>
              <div>
                <div style={{ fontWeight: 600 }}>{c.code} — {c.name}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>
                  Owner: {c.owner} · Due {c.due_date ? String(c.due_date).slice(0, 10) : "TBD"}
                </div>
              </div>
              <StatusBadge status={c.status} />
            </div>
          ))}
          <button style={styles.linkBtn} onClick={() => setActiveTab("controls")}>View all controls →</button>
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Top Risks</h3>
          {topRisks.length === 0 && <p style={{ color: "#64748b", fontSize: 13 }}>No risks logged yet.</p>}
          {topRisks.map((r) => (
            <div key={r.id} style={styles.listRow}>
              <div>
                <div style={{ fontWeight: 600 }}>{r.title}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>{r.code}</div>
              </div>
              <SeverityBadge severity={r.severity} />
            </div>
          ))}
          <button style={styles.linkBtn} onClick={() => setActiveTab("risks")}>View risk register →</button>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div style={{ ...styles.statCard, borderTop: `3px solid ${color}` }}>
      <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 13, color: "#64748b" }}>{label}</div>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span style={{ ...styles.badge, background: `${STATUS_COLORS[status]}1A`, color: STATUS_COLORS[status] }}>
      {status}
    </span>
  );
}

function SeverityBadge({ severity }) {
  return (
    <span style={{ ...styles.badge, background: `${SEVERITY_COLORS[severity]}1A`, color: SEVERITY_COLORS[severity] }}>
      {severity}
    </span>
  );
}

// ============================================================
// Frameworks
// ============================================================
function Frameworks({ frameworks, toggleFramework, controls }) {
  return (
    <div>
      <h1 style={styles.pageTitle}>Compliance Frameworks</h1>
      <div style={styles.frameworkGrid}>
        {frameworks.map((f) => {
          const relevant = controls.filter((c) => (c.frameworks || []).includes(f.key));
          const compliant = relevant.filter((c) => c.status === "Compliant").length;
          const pct = relevant.length ? Math.round((compliant / relevant.length) * 100) : 0;
          return (
            <div key={f.id} style={styles.card}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{f.name}</div>
                  <span
                    style={{
                      ...styles.tag,
                      background: f.region === "India" ? "#fef3c7" : "#dbeafe",
                      color: f.region === "India" ? "#92400e" : "#1e40af",
                    }}
                  >
                    {f.region === "India" ? "India-specific" : "Global"}
                  </span>
                </div>
                <label style={styles.switch}>
                  <input type="checkbox" checked={f.active} onChange={() => toggleFramework(f.id)} />
                  <span style={styles.slider}></span>
                </label>
              </div>
              <div style={{ fontSize: 13, color: "#64748b", margin: "8px 0" }}>{f.controls} controls</div>
              {f.active && (
                <>
                  <div style={styles.progressTrack}>
                    <div style={{ ...styles.progressFill, width: `${pct}%`, background: scoreColor(pct) }} />
                  </div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{pct}% compliant</div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// Controls
// ============================================================
function Controls({ controls, search, setSearch, statusFilter, setStatusFilter, updateControlStatus, setShowAddModal }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={styles.pageTitle}>Control Register</h1>
        <button style={styles.primaryBtn} onClick={() => setShowAddModal(true)}>+ Add Control</button>
      </div>

      <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
        <input
          style={styles.searchBar}
          placeholder="Search by name or owner..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select style={styles.select} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option>All</option>
          <option>Compliant</option>
          <option>In Review</option>
          <option>Non-Compliant</option>
        </select>
      </div>

      <div style={styles.card}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Owner</th>
              <th>Frameworks</th>
              <th>Evidence</th>
              <th>Due Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {controls.map((c) => (
              <tr key={c.id}>
                <td>{c.code}</td>
                <td>{c.name}</td>
                <td>{c.owner}</td>
                <td>
                  {(c.frameworks || []).map((fw) => (
                    <span key={fw} style={styles.tag}>{fw}</span>
                  ))}
                </td>
                <td>{c.evidence ? "✅" : "❌"}</td>
                <td>{c.due_date ? String(c.due_date).slice(0, 10) : "TBD"}</td>
                <td>
                  <select
                    style={styles.statusSelect}
                    value={c.status}
                    onChange={(e) => updateControlStatus(c.id, e.target.value)}
                  >
                    <option>Compliant</option>
                    <option>In Review</option>
                    <option>Non-Compliant</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AddControlModal({ frameworks, onAdd, onClose }) {
  const [name, setName] = useState("");
  const [owner, setOwner] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [selectedFrameworks, setSelectedFrameworks] = useState([]);

  function toggleFw(key) {
    setSelectedFrameworks((prev) => (prev.includes(key) ? prev.filter((f) => f !== key) : [...prev, key]));
  }

  function handleSubmit() {
    if (!name || !owner) return;
    onAdd({ name, owner, frameworks: selectedFrameworks, dueDate: dueDate || null });
  }

  return (
    <div style={styles.modalOverlay}>
      <div style={styles.modal}>
        <h2 style={{ marginTop: 0 }}>Add New Control</h2>
        <label style={styles.label}>Name</label>
        <input style={styles.input} value={name} onChange={(e) => setName(e.target.value)} />
        <label style={styles.label}>Owner</label>
        <input style={styles.input} value={owner} onChange={(e) => setOwner(e.target.value)} />
        <label style={styles.label}>Due Date</label>
        <input type="date" style={styles.input} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        <label style={styles.label}>Frameworks</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
          {frameworks.map((f) => (
            <button
              key={f.key}
              onClick={() => toggleFw(f.key)}
              style={{
                ...styles.tag,
                cursor: "pointer",
                border: selectedFrameworks.includes(f.key) ? "2px solid #3b82f6" : "1px solid #e2e8f0",
              }}
            >
              {f.key}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button style={styles.secondaryBtn} onClick={onClose}>Cancel</button>
          <button style={styles.primaryBtn} onClick={handleSubmit}>Add Control</button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Risk Register
// ============================================================
function RiskRegister({ risks, setActiveTab, sendAI }) {
  function getRemediation(risk) {
    setActiveTab("ai");
    sendAI(`Give me a remediation plan for this risk: "${risk.title}" (Severity: ${risk.severity}, Likelihood: ${risk.likelihood}, Impact: ${risk.impact}).`);
  }

  return (
    <div>
      <h1 style={styles.pageTitle}>Risk Register</h1>
      <div style={styles.cardGrid}>
        {risks.map((r) => (
          <div key={r.id} style={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700 }}>{r.code}</span>
              <SeverityBadge severity={r.severity} />
            </div>
            <h3 style={{ margin: "8px 0" }}>{r.title}</h3>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 8 }}>
              Likelihood: {r.likelihood} · Impact: {r.impact}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  ...styles.badge,
                  background: r.status === "Open" ? "#fee2e2" : "#fef3c7",
                  color: r.status === "Open" ? "#b91c1c" : "#92400e",
                }}
              >
                {r.status}
              </span>
              <button style={styles.smallBtn} onClick={() => getRemediation(r)}>Get AI Remediation Plan</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// Evidence Tracker
// ============================================================
function EvidenceTracker({ controls, toggleEvidence, api, setControls }) {
  const collected = controls.filter((c) => c.evidence).length;
  const missing = controls.length - collected;

  async function saveNotes(id, notes) {
    try {
      const updated = await api(`/api/controls/${id}/notes`, {
        method: "PATCH",
        body: JSON.stringify({ notes }),
      });
      setControls((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div>
      <h1 style={styles.pageTitle}>Evidence Tracker</h1>
      <div style={styles.statGrid}>
        <StatCard label="Evidence Collected" value={collected} color="#22c55e" />
        <StatCard label="Missing Evidence" value={missing} color="#ef4444" />
      </div>
      <div style={styles.card}>
        <table style={styles.table}>
          <thead>
            <tr><th>Control</th><th>Status</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {controls.map((c) => (
              <tr key={c.id}>
                <td>{c.code} — {c.name}</td>
                <td>
                  <button
                    style={{
                      ...styles.smallBtn,
                      background: c.evidence ? "#dcfce7" : "#fee2e2",
                      color: c.evidence ? "#166534" : "#b91c1c",
                    }}
                    onClick={() => toggleEvidence(c.id)}
                  >
                    {c.evidence ? "Collected" : "Missing"}
                  </button>
                </td>
                <td>
                  <input
                    style={styles.input}
                    placeholder="Add evidence notes..."
                    defaultValue={c.evidence_notes || ""}
                    onBlur={(e) => saveNotes(c.id, e.target.value)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// AI Co-Pilot
// ============================================================
function AICoPilot({ messages, input, setInput, onSend, onQuickPrompt, loading }) {
  return (
    <div>
      <h1 style={styles.pageTitle}>AI Co-Pilot</h1>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {QUICK_PROMPTS.map((p) => (
          <button key={p} style={styles.quickPromptBtn} onClick={() => onQuickPrompt(p)}>{p}</button>
        ))}
      </div>
      <div style={styles.chatWindow}>
        {messages.map((m, i) => (
          <div
            key={i}
            style={{ ...styles.chatBubble, ...(m.role === "user" ? styles.chatBubbleUser : styles.chatBubbleAssistant) }}
          >
            {m.text}
          </div>
        ))}
        {loading && <div style={styles.chatBubbleAssistant}>Thinking...</div>}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input
          style={{ ...styles.input, flex: 1 }}
          placeholder="Ask about gap analysis, policies, remediation..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onSend()}
        />
        <button style={styles.primaryBtn} onClick={onSend}>Send</button>
      </div>
    </div>
  );
}

// ============================================================
// Reports
// ============================================================
function Reports({ frameworks }) {
  const activeKeys = frameworks.filter((f) => f.active).map((f) => f.key);
  return (
    <div>
      <h1 style={styles.pageTitle}>Reports</h1>
      <div style={styles.cardGrid}>
        {REPORTS.map((r) => {
          const gatedOff = r.gated && !activeKeys.includes(r.gated);
          return (
            <div key={r.name} style={{ ...styles.card, opacity: gatedOff ? 0.5 : 1 }}>
              <h3 style={{ margin: "0 0 8px" }}>{r.name}</h3>
              <p style={{ fontSize: 13, color: "#64748b" }}>
                {gatedOff ? `Activate ${r.gated} framework to unlock` : "Ready to generate"}
              </p>
              <button style={styles.smallBtn} disabled={gatedOff}>{gatedOff ? "Locked" : "Download Report"}</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// Inline Styles
// ============================================================
const styles = {
  app: { display: "flex", minHeight: "100vh", fontFamily: "'DM Sans', sans-serif", background: "#f8fafc", color: "#1e293b" },
  centerScreen: { display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "sans-serif", textAlign: "center" },
  authWrapper: { display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "#0f172a", fontFamily: "'DM Sans', sans-serif" },
  authCard: { background: "#fff", borderRadius: 16, padding: 36, width: 380, boxShadow: "0 10px 40px rgba(0,0,0,0.2)" },
  errorBox: { background: "#fee2e2", color: "#b91c1c", padding: "8px 12px", borderRadius: 8, fontSize: 13, marginBottom: 12 },
  sidebar: { width: 240, background: "#0f172a", color: "#fff", display: "flex", flexDirection: "column", padding: "20px 16px" },
  logo: { display: "flex", alignItems: "center", gap: 10, marginBottom: 32 },
  logoMark: { width: 32, height: 32, background: "#3b82f6", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "#fff" },
  logoText: { fontWeight: 700, fontSize: 16, letterSpacing: 0.5 },
  nav: { display: "flex", flexDirection: "column", gap: 4, flex: 1 },
  navItem: { textAlign: "left", padding: "10px 14px", borderRadius: 8, background: "transparent", border: "none", color: "#cbd5e1", cursor: "pointer", fontSize: 14 },
  navItemActive: { background: "#1e293b", color: "#fff", fontWeight: 600 },
  sidebarFooter: { display: "flex", gap: 10, alignItems: "center", paddingTop: 16, borderTop: "1px solid #1e293b" },
  userBadge: { width: 32, height: 32, borderRadius: "50%", background: "#334155", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  logoutBtn: { background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 16 },
  main: { flex: 1, display: "flex", flexDirection: "column" },
  topbar: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 28px", background: "#fff", borderBottom: "1px solid #e2e8f0" },
  searchBar: { flex: 1, maxWidth: 400, padding: "10px 14px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14 },
  scoreBadge: { display: "flex", flexDirection: "column", alignItems: "flex-end" },
  content: { padding: 28, flex: 1, overflowY: "auto" },
  pageTitle: { fontSize: 24, fontWeight: 700, marginBottom: 20 },
  statGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 16, marginBottom: 20 },
  statCard: { background: "#fff", borderRadius: 10, padding: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" },
  card: { background: "#fff", borderRadius: 12, padding: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.06)", marginBottom: 20 },
  cardTitle: { margin: "0 0 12px", fontSize: 16, fontWeight: 700 },
  cardGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 },
  frameworkGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 },
  twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },
  progressTrack: { height: 8, background: "#e2e8f0", borderRadius: 4, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4, transition: "width 0.3s" },
  listRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #f1f5f9" },
  badge: { fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999 },
  tag: { fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 6, background: "#e0e7ff", color: "#3730a3", marginRight: 4, display: "inline-block" },
  switch: { position: "relative", display: "inline-block", width: 40, height: 22 },
  slider: { position: "absolute", cursor: "pointer", inset: 0, background: "#cbd5e1", borderRadius: 999 },
  linkBtn: { background: "none", border: "none", color: "#3b82f6", fontWeight: 600, cursor: "pointer", marginTop: 8, padding: 0, fontSize: 13 },
  primaryBtn: { background: "#3b82f6", color: "#fff", border: "none", borderRadius: 8, padding: "10px 18px", fontWeight: 600, cursor: "pointer", fontSize: 14 },
  secondaryBtn: { background: "#f1f5f9", color: "#1e293b", border: "none", borderRadius: 8, padding: "10px 18px", fontWeight: 600, cursor: "pointer", fontSize: 14 },
  smallBtn: { background: "#eff6ff", color: "#1d4ed8", border: "none", borderRadius: 6, padding: "6px 12px", fontWeight: 600, cursor: "pointer", fontSize: 12 },
  select: { padding: "10px 14px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14 },
  statusSelect: { padding: "4px 8px", borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 14 },
  input: { padding: "10px 14px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14, width: "100%", marginBottom: 12 },
  label: { fontSize: 13, fontWeight: 600, marginBottom: 4, display: "block" },
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 },
  modal: { background: "#fff", borderRadius: 12, padding: 24, width: 420 },
  quickPromptBtn: { background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 999, padding: "8px 14px", fontSize: 13, cursor: "pointer" },
  chatWindow: { background: "#fff", borderRadius: 12, padding: 16, height: 400, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" },
  chatBubble: { maxWidth: "75%", padding: "10px 14px", borderRadius: 12, fontSize: 14, lineHeight: 1.5 },
  chatBubbleUser: { background: "#3b82f6", color: "#fff", alignSelf: "flex-end" },
  chatBubbleAssistant: { background: "#f1f5f9", color: "#1e293b", alignSelf: "flex-start" },
};
