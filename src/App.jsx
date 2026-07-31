import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import * as api from "./api.js";

// ─── Helpers ────────────────────────────────────────────────────────────────
const formatDecimal = (hours) => hours.toFixed(2);

const formatEUR = (n) => (n || 0).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

const timeToMinutes = (t) => {
  if (!t) return 0;
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const calcDurationHours = (start, end) => {
  const diff = timeToMinutes(end) - timeToMinutes(start);
  return diff > 0 ? diff / 60 : 0;
};

const todayStr = () => new Date().toISOString().slice(0, 10);

const monthName = (m) =>
  ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"][m];

const formatDate = (d) => {
  const [y, m, day] = d.split("-");
  return `${day}.${m}.${y}`;
};

const projectLabel = (proj) => proj ? `${proj.client} – ${proj.name}` : "–";

// ─── CSV Export ─────────────────────────────────────────────────────────────
const downloadCSV = (rows, filename) => {
  const BOM = "\uFEFF";
  const sep = ";";
  const csv = BOM + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(sep)).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const downloadJSON = (data, filename) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

// ─── Icons ──────────────────────────────────────────────────────────────────
const Icon = ({ d, size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d={d} />
  </svg>
);

const Icons = {
  clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2",
  folder: "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  plus: "M12 5v14M5 12h14",
  edit: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z",
  trash: "M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
  x: "M18 6L6 18M6 6l12 12",
  check: "M20 6L9 17l-5-5",
  home: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  lock: "M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 10 0v4",
  save: "M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
};

// ─── UI Components ──────────────────────────────────────────────────────────
const Card = ({ children, className = "" }) => (
  <div className={`bg-surface rounded-xl shadow-sm border border-slate/20 ${className}`}>{children}</div>
);

const Button = ({ children, onClick, variant = "primary", size = "md", className = "", disabled = false, title = "" }) => {
  const base = "inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-ink";
  const variants = {
    primary: "bg-signal text-white hover:bg-deep focus:ring-signal",
    secondary: "bg-white/5 text-text hover:bg-white/10 focus:ring-slate",
    danger: "bg-danger/10 text-danger hover:bg-danger/20 focus:ring-danger",
    ghost: "text-text-dim hover:text-text hover:bg-white/5 focus:ring-slate",
    success: "bg-success text-white hover:brightness-110 focus:ring-success",
    warning: "bg-warning text-ink hover:brightness-110 focus:ring-warning",
  };
  const sizes = { sm: "px-3 py-1.5 text-sm", md: "px-4 py-2 text-sm", lg: "px-6 py-3 text-base" };
  return (
    <button onClick={onClick} disabled={disabled} title={title} className={`${base} ${variants[variant]} ${sizes[size]} ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}>
      {children}
    </button>
  );
};

const Input = ({ label, ...props }) => (
  <div className="flex flex-col gap-1">
    {label && <label className="text-sm font-medium text-text-dim">{label}</label>}
    <input {...props} className={`bg-ink/50 border border-slate/40 text-text placeholder-text-muted rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-signal focus:border-transparent ${props.className || ""}`} />
  </div>
);

const Select = ({ label, options, ...props }) => (
  <div className="flex flex-col gap-1">
    {label && <label className="text-sm font-medium text-text-dim">{label}</label>}
    <select {...props} className="bg-ink/50 border border-slate/40 text-text rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-signal focus:border-transparent">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

const Modal = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-surface rounded-2xl shadow-2xl border border-slate/20 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-slate/20">
          <h2 className="text-lg font-semibold text-text">{title}</h2>
          <button onClick={onClose} className="text-text-muted hover:text-text"><Icon d={Icons.x} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};

const Stat = ({ label, value, sub, color = "blue" }) => {
  const colors = { blue: "text-signal", emerald: "text-success", purple: "text-text", amber: "text-warning" };
  return (
    <Card className="p-5">
      <div className="text-sm text-text-dim mb-1">{label}</div>
      <div className={`text-2xl font-bold font-mono tabular-nums ${colors[color] || colors.blue}`}>{value}</div>
      {sub && <div className="text-xs text-text-muted mt-1">{sub}</div>}
    </Card>
  );
};

const Badge = ({ children, color = "gray" }) => {
  const colors = { gray: "bg-white/10 text-text-dim", green: "bg-success/15 text-success", amber: "bg-warning/15 text-warning" };
  return <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${colors[color] || colors.gray}`}>{children}</span>;
};

const TabBar = ({ tabs, active, onChange }) => (
  <div className="flex gap-1 bg-white/5 p-1 rounded-xl">
    {tabs.map((t) => (
      <button key={t.id} onClick={() => onChange(t.id)}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${active === t.id ? "bg-signal/15 text-signal shadow-sm" : "text-text-dim hover:text-text"}`}>
        <Icon d={Icons[t.icon]} size={16} />
        <span className="hidden sm:inline">{t.label}</span>
      </button>
    ))}
  </div>
);

// ─── LOGIN / SETUP SCREEN ───────────────────────────────────────────────────
function LoginScreen({ onLogin }) {
  const [mode, setMode] = useState(null); // null = loading, 'setup', 'login'
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.authStatus().then((s) => setMode(s.needsSetup ? "setup" : "login")).catch(() => setMode("login"));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "setup") {
        await api.authSetup(username, password);
      }
      const { user } = await api.authLogin(username, password);
      onLogin(user);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  if (mode === null) return <div className="min-h-screen flex items-center justify-center"><div className="text-text-muted">Laden...</div></div>;

  return (
    <div className="min-h-screen bg-ink flex items-center justify-center px-4">
      <Card className="w-full max-w-md p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-signal/15 rounded-2xl mb-4">
            <Icon d={Icons.clock} size={28} className="text-signal" />
          </div>
          <h1 className="text-2xl font-bold text-text">Zeiterfassung</h1>
          <p className="text-sm text-text-dim mt-1">
            {mode === "setup" ? "Erstelle deinen Zugang" : "Bitte anmelden"}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Benutzername" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin" autoFocus />
          <Input label="Passwort" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === "setup" ? "Min. 6 Zeichen" : "••••••"} />
          {error && <div className="text-sm text-danger bg-danger/10 rounded-lg p-3">{error}</div>}
          <Button onClick={() => {}} className="w-full" size="lg" disabled={loading || !username || !password}>
            {loading ? "..." : mode === "setup" ? "Zugang erstellen" : "Anmelden"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

// ─── MAIN APP ───────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [projects, setProjects] = useState([]);
  const [entries, setEntries] = useState([]);
  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);

  // Check existing session
  useEffect(() => {
    api.authMe().then(({ user }) => setUser(user)).catch(() => {}).finally(() => setAuthChecked(true));
  }, []);

  // Load data when logged in
  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [p, e] = await Promise.all([api.getProjects(), api.getEntries()]);
      setProjects(p);
      setEntries(e);
    } catch {}
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (toast) { const t = setTimeout(() => setToast(null), 3000); return () => clearTimeout(t); }
  }, [toast]);

  const showToast = (msg, type = "success") => setToast({ msg, type });

  // ─── CRUD wrappers ──────────────────────────────────────────────────────
  const addProject = async (p) => {
    const created = await api.createProject(p);
    setProjects((prev) => [created, ...prev]);
  };
  const editProject = async (p) => {
    const updated = await api.updateProject(p.id, p);
    setProjects((prev) => prev.map((x) => x.id === p.id ? updated : x));
  };
  const removeProject = async (id) => {
    await api.deleteProject(id);
    setProjects((prev) => prev.filter((x) => x.id !== id));
    setEntries((prev) => prev.filter((e) => e.projectId !== id));
  };

  const addEntry = async (e) => {
    const created = await api.createEntry(e);
    setEntries((prev) => [created, ...prev]);
  };
  const editEntry = async (e) => {
    await api.updateEntry(e.id, e);
    setEntries((prev) => prev.map((x) => x.id === e.id ? e : x));
  };
  const removeEntry = async (id) => {
    await api.deleteEntry(id);
    setEntries((prev) => prev.filter((x) => x.id !== id));
  };
  const handleMarkBilled = async (ids) => {
    await api.markBilled(ids);
    setEntries((prev) => prev.map((e) => ids.includes(e.id) ? { ...e, billed: true, billedAt: new Date().toISOString() } : e));
    showToast(`${ids.length} Einträge als abgerechnet markiert.`);
  };

  const handleExportBackup = async () => {
    const data = await api.exportBackup();
    downloadJSON(data, `zeiterfassung_backup_${todayStr()}.json`);
    showToast("Backup exportiert.");
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const data = JSON.parse(text);
      await api.importBackup(data);
      await loadData();
      showToast("Backup importiert.");
    } catch { showToast("Fehler beim Import.", "error"); }
    e.target.value = "";
  };

  const handleLogout = async () => {
    await api.authLogout();
    setUser(null);
  };

  // ─── Render ─────────────────────────────────────────────────────────────
  if (!authChecked) return <div className="min-h-screen flex items-center justify-center"><div className="text-text-muted">Laden...</div></div>;
  if (!user) return <LoginScreen onLogin={setUser} />;

  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: "home" },
    { id: "time", label: "Zeiterfassung", icon: "clock" },
    { id: "projects", label: "Projekte", icon: "folder" },
    { id: "billing", label: "Abrechnung", icon: "download" },
  ];

  return (
    <div className="min-h-screen bg-ink">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-text">Zeiterfassung</h1>
            <p className="text-sm text-text-dim">Beraterprojekte verwalten & abrechnen</p>
          </div>
          <div className="flex items-center gap-3">
            <TabBar tabs={tabs} active={tab} onChange={setTab} />
            <div className="flex gap-1">
              <button onClick={handleExportBackup} title="Backup exportieren" className="text-text-muted hover:text-text p-2 hover:bg-white/10 rounded-lg"><Icon d={Icons.save} size={18} /></button>
              <button onClick={() => fileInputRef.current?.click()} title="Backup importieren" className="text-text-muted hover:text-text p-2 hover:bg-white/10 rounded-lg"><Icon d={Icons.upload} size={18} /></button>
              <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
              <button onClick={handleLogout} title="Abmelden" className="text-text-muted hover:text-danger p-2 hover:bg-white/10 rounded-lg"><Icon d={Icons.logout} size={18} /></button>
            </div>
          </div>
        </div>

        {tab === "dashboard" && <Dashboard projects={projects} entries={entries} setTab={setTab} />}
        {tab === "time" && <TimeTracking projects={projects} entries={entries} addEntry={addEntry} updateEntry={editEntry} deleteEntry={removeEntry} />}
        {tab === "projects" && <ProjectManager projects={projects} addProject={addProject} updateProject={editProject} deleteProject={removeProject} entries={entries} />}
        {tab === "billing" && <Billing projects={projects} entries={entries} markAsBilled={handleMarkBilled} showToast={showToast} />}

        {toast && (
          <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium ${toast.type === "error" ? "bg-danger text-white" : "bg-surface text-text border border-slate/30"}`}>
            {toast.msg}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── DASHBOARD ──────────────────────────────────────────────────────────────
function Dashboard({ projects, entries, setTab }) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const monthEntries = entries.filter((e) => e.date.startsWith(currentMonth));
  const totalHoursMonth = monthEntries.reduce((s, e) => s + (e.durationHours || 0), 0);
  const unbilledCount = entries.filter((e) => !e.billed).length;
  const projectHours = {};
  monthEntries.forEach((e) => { projectHours[e.projectId] = (projectHours[e.projectId] || 0) + (e.durationHours || 0); });
  const maxHours = Math.max(...Object.values(projectHours), 1);
  const recentEntries = entries.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Stunden diesen Monat" value={formatDecimal(totalHoursMonth)} sub={`${formatDecimal(totalHoursMonth / 8)} Tage`} />
        <Stat label="Einträge diesen Monat" value={monthEntries.length} color="emerald" />
        <Stat label="Aktive Projekte" value={projects.length} color="purple" />
        <Stat label="Nicht abgerechnet" value={unbilledCount} sub={`von ${entries.length} gesamt`} color="amber" />
      </div>
      {Object.keys(projectHours).length > 0 && (
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-text mb-4">Stunden pro Projekt – {monthName(now.getMonth())} {now.getFullYear()}</h3>
          <div className="space-y-3">
            {Object.entries(projectHours).sort((a, b) => b[1] - a[1]).map(([pid, hrs]) => {
              const proj = projects.find((p) => p.id === pid);
              return (
                <div key={pid} className="flex items-center gap-3">
                  <div className="w-40 text-sm text-text-dim truncate">{projectLabel(proj)}</div>
                  <div className="flex-1 bg-white/10 rounded-full h-6 relative overflow-hidden">
                    <div className="h-full rounded-full bg-signal transition-all" style={{ width: `${(hrs / maxHours) * 100}%` }} />
                    <span className="absolute inset-0 flex items-center px-3 text-xs font-medium font-mono tabular-nums text-text">{formatDecimal(hrs)}h</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-text">Letzte Einträge</h3>
          <Button variant="ghost" size="sm" onClick={() => setTab("time")}>Alle anzeigen</Button>
        </div>
        {recentEntries.length === 0 ? (
          <p className="text-sm text-text-muted py-6 text-center">Noch keine Zeiteinträge vorhanden.</p>
        ) : (
          <div className="divide-y divide-white/5">
            {recentEntries.map((e) => {
              const proj = projects.find((p) => p.id === e.projectId);
              return (
                <div key={e.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-text">
                      {projectLabel(proj)} <span className="text-text-muted font-normal">· {e.activity}</span>
                      {e.billed && <Badge color="green"><Icon d={Icons.lock} size={10} /> abgerechnet</Badge>}
                    </div>
                    <div className="text-xs text-text-muted font-mono">{formatDate(e.date)} · {e.startTime}–{e.endTime}</div>
                  </div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-signal">{formatDecimal(e.durationHours || 0)}h</div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      {projects.length === 0 && (
        <Card className="p-8 text-center">
          <Icon d={Icons.folder} size={40} className="mx-auto text-text-muted mb-3" />
          <p className="text-text font-medium mb-1">Starte mit einem Projekt</p>
          <p className="text-sm text-text-muted mb-4">Lege zuerst ein Projekt an, um Zeiten zu erfassen.</p>
          <Button onClick={() => setTab("projects")}>Projekt anlegen</Button>
        </Card>
      )}
    </div>
  );
}

// ─── TIME TRACKING ──────────────────────────────────────────────────────────
function TimeTracking({ projects, entries, addEntry, updateEntry, deleteEntry }) {
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState({ project: "", month: "", status: "" });

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (filter.project && e.projectId !== filter.project) return false;
      if (filter.month && !e.date.startsWith(filter.month)) return false;
      if (filter.status === "billed" && !e.billed) return false;
      if (filter.status === "open" && e.billed) return false;
      return true;
    }).sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));
  }, [entries, filter]);

  const totalFiltered = filtered.reduce((s, e) => s + (e.durationHours || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => { setEditing(null); setShowForm(true); }}><Icon d={Icons.plus} size={16} /> Neuer Eintrag</Button>
        <div className="flex-1" />
        <select value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))} className="bg-ink/50 border border-slate/40 text-text rounded-lg px-3 py-2 text-sm">
          <option value="">Alle Status</option><option value="open">Offen</option><option value="billed">Abgerechnet</option>
        </select>
        <select value={filter.project} onChange={(e) => setFilter((f) => ({ ...f, project: e.target.value }))} className="bg-ink/50 border border-slate/40 text-text rounded-lg px-3 py-2 text-sm">
          <option value="">Alle Projekte</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{projectLabel(p)}</option>)}
        </select>
        <input type="month" value={filter.month} onChange={(e) => setFilter((f) => ({ ...f, month: e.target.value }))} className="bg-ink/50 border border-slate/40 text-text rounded-lg px-3 py-2 text-sm" />
      </div>

      {filtered.length > 0 && (
        <div className="text-sm text-text-dim">
          {filtered.length} Einträge · <span className="font-semibold font-mono tabular-nums text-signal">{formatDecimal(totalFiltered)}h</span> ({formatDecimal(totalFiltered / 8)} Tage)
          {" · "}<span className="text-success">{filtered.filter((e) => e.billed).length} abgerechnet</span>
          {" · "}<span className="text-warning">{filtered.filter((e) => !e.billed).length} offen</span>
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title={editing ? "Eintrag bearbeiten" : "Neuer Zeiteintrag"}>
        <TimeEntryForm projects={projects} initial={editing} onSave={async (e) => { if (editing) await updateEntry(e); else await addEntry(e); setShowForm(false); setEditing(null); }} onCancel={() => { setShowForm(false); setEditing(null); }} />
      </Modal>

      <Card>
        {filtered.length === 0 ? <p className="text-sm text-text-muted py-12 text-center">Keine Einträge gefunden.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate/20 text-left text-text-dim">
                  <th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Datum</th><th className="p-3 font-medium">Projekt</th>
                  <th className="p-3 font-medium">Tätigkeit</th><th className="p-3 font-medium">Beschreibung</th>
                  <th className="p-3 font-medium">Von</th><th className="p-3 font-medium">Bis</th>
                  <th className="p-3 font-medium text-right">Stunden</th><th className="p-3 font-medium text-right">Tage</th><th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => {
                  const proj = projects.find((p) => p.id === e.projectId);
                  const isBilled = e.billed;
                  return (
                    <tr key={e.id} className={`border-b border-white/5 transition ${isBilled ? "bg-white/5" : "hover:bg-signal/5"}`}>
                      <td className="p-3">{isBilled ? <Badge color="green"><Icon d={Icons.lock} size={10} /> Abgerechnet</Badge> : <Badge color="amber">Offen</Badge>}</td>
                      <td className="p-3 whitespace-nowrap font-mono">{formatDate(e.date)}</td>
                      <td className="p-3 text-text">{projectLabel(proj)}</td>
                      <td className="p-3 text-text-dim">{e.activity}</td>
                      <td className="p-3 text-text-dim max-w-[200px] truncate">{e.description}</td>
                      <td className="p-3 whitespace-nowrap font-mono">{e.startTime}</td>
                      <td className="p-3 whitespace-nowrap font-mono">{e.endTime}</td>
                      <td className="p-3 text-right font-medium font-mono tabular-nums text-text">{formatDecimal(e.durationHours || 0)}</td>
                      <td className="p-3 text-right font-mono tabular-nums text-text-dim">{formatDecimal((e.durationHours || 0) / 8)}</td>
                      <td className="p-3">{!isBilled && (
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => { setEditing(e); setShowForm(true); }} className="text-text-muted hover:text-signal p-1"><Icon d={Icons.edit} size={14} /></button>
                          <button onClick={async () => { if (confirm("Eintrag löschen?")) await deleteEntry(e.id); }} className="text-text-muted hover:text-danger p-1"><Icon d={Icons.trash} size={14} /></button>
                        </div>
                      )}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-white/5 font-semibold text-text">
                  <td className="p-3" colSpan={7}>Gesamt</td>
                  <td className="p-3 text-right font-mono tabular-nums">{formatDecimal(totalFiltered)}h</td>
                  <td className="p-3 text-right font-mono tabular-nums">{formatDecimal(totalFiltered / 8)}</td><td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── TIME ENTRY FORM ────────────────────────────────────────────────────────
function TimeEntryForm({ projects, initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial || { date: todayStr(), projectId: projects[0]?.id || "", activity: "", startTime: "09:00", endTime: "17:00", description: "" });
  const [saving, setSaving] = useState(false);
  const selectedProject = projects.find((p) => p.id === form.projectId);
  const activities = selectedProject?.activities || [];

  useEffect(() => {
    if (!initial && activities.length > 0 && !activities.find((a) => a.name === form.activity)) {
      setForm((f) => ({ ...f, activity: activities[0].name }));
    }
  }, [form.projectId]);

  const durationHours = calcDurationHours(form.startTime, form.endTime);

  const handleSubmit = async () => {
    if (!form.projectId || durationHours <= 0) return;
    setSaving(true);
    try { await onSave({ ...form, durationHours }); } catch {} finally { setSaving(false); }
  };

  if (projects.length === 0) return <p className="text-sm text-text-dim">Bitte lege zuerst ein Projekt an.</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Input label="Datum" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <Select label="Projekt" value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} options={projects.map((p) => ({ value: p.id, label: projectLabel(p) }))} />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Input label="Von" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
        <Input label="Bis" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-text-dim">Dauer</label>
          <div className="bg-ink/50 border border-slate/40 rounded-lg px-3 py-2 text-sm font-semibold font-mono tabular-nums text-signal">
            {formatDecimal(durationHours)}h ({formatDecimal(durationHours / 8)} Tage)
          </div>
        </div>
      </div>
      {activities.length > 0 && (
        <Select label="Tätigkeit" value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} options={activities.map((a) => ({ value: a.name, label: `${a.name} (${a.dailyRate}€/Tag)` }))} />
      )}
      <Input label="Beschreibung" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Kurze Beschreibung der Tätigkeit..." />
      <div className="flex gap-3 justify-end pt-2">
        <Button variant="secondary" onClick={onCancel}>Abbrechen</Button>
        <Button onClick={handleSubmit} disabled={durationHours <= 0 || saving}><Icon d={Icons.check} size={16} /> {initial ? "Speichern" : "Eintragen"}</Button>
      </div>
    </div>
  );
}

// ─── PROJECT MANAGER ────────────────────────────────────────────────────────
function ProjectManager({ projects, addProject, updateProject, deleteProject, entries }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  return (
    <div className="space-y-4">
      <Button onClick={() => { setEditing(null); setShowForm(true); }}><Icon d={Icons.plus} size={16} /> Neues Projekt</Button>
      <Modal open={showForm} onClose={() => setShowForm(false)} title={editing ? "Projekt bearbeiten" : "Neues Projekt"}>
        <ProjectForm initial={editing} onSave={async (p) => { if (editing) await updateProject(p); else await addProject(p); setShowForm(false); setEditing(null); }} onCancel={() => { setShowForm(false); setEditing(null); }} />
      </Modal>
      {projects.length === 0 ? <Card className="p-12 text-center"><p className="text-text-muted">Noch keine Projekte angelegt.</p></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => {
            const projEntries = entries.filter((e) => e.projectId === p.id);
            const totalH = projEntries.reduce((s, e) => s + (e.durationHours || 0), 0);
            const billedH = projEntries.filter((e) => e.billed).reduce((s, e) => s + (e.durationHours || 0), 0);
            return (
              <Card key={p.id} className="p-5">
                <div className="flex items-start justify-between">
                  <div><h3 className="font-semibold text-text">{p.name}</h3><p className="text-sm text-text-dim">{p.client}</p></div>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditing(p); setShowForm(true); }} className="text-text-muted hover:text-signal p-1"><Icon d={Icons.edit} size={16} /></button>
                    <button onClick={async () => { if (confirm(`Projekt "${p.name}" und alle Zeiteinträge löschen?`)) await deleteProject(p.id); }} className="text-text-muted hover:text-danger p-1"><Icon d={Icons.trash} size={16} /></button>
                  </div>
                </div>
                <div className="mt-3 text-sm text-text-dim">
                  {formatDecimal(totalH)}h erfasst · {projEntries.length} Einträge
                  {billedH > 0 && <span className="text-success ml-2">· {formatDecimal(billedH)}h abgerechnet</span>}
                </div>
                {p.activities.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.activities.map((a, i) => <span key={i} className="bg-signal/15 text-signal text-xs px-2 py-1 rounded-full">{a.name}: {a.dailyRate}€/Tag</span>)}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── PROJECT FORM ───────────────────────────────────────────────────────────
function ProjectForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial || { name: "", client: "", activities: [{ name: "Projektarbeit", dailyRate: 1200 }] });
  const [saving, setSaving] = useState(false);

  const addActivity = () => setForm({ ...form, activities: [...form.activities, { name: "", dailyRate: 0 }] });
  const removeActivity = (i) => setForm({ ...form, activities: form.activities.filter((_, j) => j !== i) });
  const updateActivity = (i, field, val) => {
    const acts = [...form.activities];
    acts[i] = { ...acts[i], [field]: field === "dailyRate" ? Number(val) : val };
    setForm({ ...form, activities: acts });
  };
  const valid = form.name && form.client && form.activities.length > 0 && form.activities.every((a) => a.name && a.dailyRate > 0);

  return (
    <div className="space-y-4">
      <Input label="Projektname" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="z.B. Digitalisierung Vertrieb" />
      <Input label="Kunde" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} placeholder="z.B. Acme GmbH" />
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-text-dim">Tätigkeiten & Tagessätze</label>
          <Button variant="ghost" size="sm" onClick={addActivity}><Icon d={Icons.plus} size={14} /> Hinzufügen</Button>
        </div>
        <div className="space-y-2">
          {form.activities.map((a, i) => (
            <div key={i} className="flex gap-2 items-center">
              <input className="flex-1 bg-ink/50 border border-slate/40 text-text placeholder-text-muted rounded-lg px-3 py-2 text-sm" placeholder="Tätigkeit" value={a.name} onChange={(e) => updateActivity(i, "name", e.target.value)} />
              <div className="flex items-center gap-1">
                <input className="w-24 bg-ink/50 border border-slate/40 text-text rounded-lg px-3 py-2 text-sm text-right font-mono tabular-nums" type="number" value={a.dailyRate} onChange={(e) => updateActivity(i, "dailyRate", e.target.value)} />
                <span className="text-sm text-text-dim">€/Tag</span>
              </div>
              {form.activities.length > 1 && <button onClick={() => removeActivity(i)} className="text-text-muted hover:text-danger p-1"><Icon d={Icons.x} size={14} /></button>}
            </div>
          ))}
        </div>
        <p className="text-xs text-text-muted mt-2">1 Tag = 8 Stunden.</p>
      </div>
      <div className="flex gap-3 justify-end pt-2">
        <Button variant="secondary" onClick={onCancel}>Abbrechen</Button>
        <Button onClick={async () => { setSaving(true); try { await onSave(form); } finally { setSaving(false); } }} disabled={!valid || saving}><Icon d={Icons.check} size={16} /> {initial ? "Speichern" : "Anlegen"}</Button>
      </div>
    </div>
  );
}

// ─── BILLING / EXPORT ───────────────────────────────────────────────────────
function Billing({ projects, entries, markAsBilled, showToast }) {
  const now = new Date();
  const [fromDate, setFromDate] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`);
  const [toDate, setToDate] = useState(todayStr());
  const [projectFilter, setProjectFilter] = useState("");
  const [showBilled, setShowBilled] = useState(false);

  const filtered = useMemo(() => {
    return entries.filter((e) => e.date >= fromDate && e.date <= toDate).filter((e) => !projectFilter || e.projectId === projectFilter).filter((e) => showBilled || !e.billed).sort((a, b) => a.date.localeCompare(b.date));
  }, [entries, fromDate, toDate, projectFilter, showBilled]);

  const unbilledFiltered = filtered.filter((e) => !e.billed);
  const totalHours = filtered.reduce((s, e) => s + (e.durationHours || 0), 0);
  const totalDays = totalHours / 8;

  const rateFor = (e) => {
    const proj = projects.find((p) => p.id === e.projectId);
    return proj?.activities?.find((a) => a.name === e.activity)?.dailyRate || 0;
  };
  const amountFor = (e) => ((e.durationHours || 0) / 8) * rateFor(e);
  const totalAmount = filtered.reduce((s, e) => s + amountFor(e), 0);

  const byProject = {};
  filtered.forEach((e) => {
    if (!byProject[e.projectId]) byProject[e.projectId] = { hours: 0, entries: 0, amount: 0, byActivity: {} };
    byProject[e.projectId].hours += e.durationHours || 0;
    byProject[e.projectId].entries += 1;
    byProject[e.projectId].amount += amountFor(e);
    if (!byProject[e.projectId].byActivity[e.activity]) byProject[e.projectId].byActivity[e.activity] = 0;
    byProject[e.projectId].byActivity[e.activity] += e.durationHours || 0;
  });

  const handleExportCSV = () => {
    const header = ["Datum", "Kunde – Projekt", "Tätigkeit", "Beschreibung", "Von", "Bis", "Stunden", "Tage", "Tagessatz (€)", "Betrag (€)", "Status"];
    const rows = filtered.map((e) => {
      const days = (e.durationHours || 0) / 8;
      return [formatDate(e.date), projectLabel(projects.find((p) => p.id === e.projectId)), e.activity, e.description, e.startTime, e.endTime, formatDecimal(e.durationHours || 0), formatDecimal(days), rateFor(e), formatDecimal(amountFor(e)), e.billed ? "Abgerechnet" : "Offen"];
    });
    rows.push(["", "", "", "", "", "GESAMT:", formatDecimal(totalHours), formatDecimal(totalDays), "", formatDecimal(totalAmount), ""]);
    downloadCSV([header, ...rows], `Abrechnung_${fromDate}_${toDate}.csv`);
  };

  const handleExportXLSX = async () => {
    try {
      await buildXlsx();
    } catch (err) {
      console.error("Excel-Export fehlgeschlagen:", err);
      showToast?.("Excel-Export fehlgeschlagen.", "error");
    }
  };

  const buildXlsx = async () => {
    const writeXlsxFile = (await import("write-excel-file/browser")).default;
    const EUR = '#,##0.00" €"';
    const headerRow = ["Datum", "Kunde – Projekt", "Tätigkeit", "Beschreibung", "Von", "Bis", "Stunden", "Tage", "Tagessatz (€)", "Betrag (€)", "Status"]
      .map((h) => ({ value: h, fontWeight: "bold" }));
    const dataRows = filtered.map((e) => {
      const days = (e.durationHours || 0) / 8;
      return [
        { value: formatDate(e.date), type: String },
        { value: projectLabel(projects.find((p) => p.id === e.projectId)), type: String },
        { value: e.activity, type: String },
        { value: e.description || "", type: String },
        { value: e.startTime, type: String },
        { value: e.endTime, type: String },
        { value: e.durationHours || 0, type: Number, format: "0.00" },
        { value: days, type: Number, format: "0.00" },
        { value: rateFor(e), type: Number, format: EUR },
        { value: amountFor(e), type: Number, format: EUR },
        { value: e.billed ? "Abgerechnet" : "Offen", type: String },
      ];
    });
    const totalRow = [
      { value: "GESAMT", fontWeight: "bold" },
      null, null, null, null, null,
      { value: totalHours, type: Number, format: "0.00", fontWeight: "bold" },
      { value: totalDays, type: Number, format: "0.00", fontWeight: "bold" },
      null,
      { value: totalAmount, type: Number, format: EUR, fontWeight: "bold" },
      null,
    ];
    const columns = [{ width: 12 }, { width: 30 }, { width: 18 }, { width: 32 }, { width: 8 }, { width: 8 }, { width: 10 }, { width: 8 }, { width: 15 }, { width: 15 }, { width: 13 }];
    // write-excel-file v4: writeXlsxFile() returns { toBlob, toFile } — the download
    // is only triggered by .toFile(), there is no `fileName` option.
    await writeXlsxFile([headerRow, ...dataRows, totalRow], {
      columns,
      sheet: "Abrechnung",
    }).toFile(`Abrechnung_${fromDate}_${toDate}.xlsx`);
  };

  const handleMarkBilled = () => {
    const ids = unbilledFiltered.map((e) => e.id);
    if (ids.length && confirm(`${ids.length} offene Einträge als abgerechnet markieren?\n\nAbgerechnete Einträge können nicht mehr bearbeitet werden.`)) {
      markAsBilled(ids);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-text mb-4">Abrechnungszeitraum</h3>
        <div className="flex flex-wrap gap-4 items-end">
          <Input label="Von" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <Input label="Bis" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <Select label="Projekt" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} options={[{ value: "", label: "Alle Projekte" }, ...projects.map((p) => ({ value: p.id, label: projectLabel(p) }))]} />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-text-dim">Anzeige</label>
            <label className="flex items-center gap-2 border border-slate/40 rounded-lg px-3 py-2 text-sm cursor-pointer hover:bg-white/5 text-text">
              <input type="checkbox" checked={showBilled} onChange={(e) => setShowBilled(e.target.checked)} className="rounded accent-signal" />Abgerechnete anzeigen
            </label>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <Button variant="success" onClick={handleExportXLSX} disabled={!filtered.length}><Icon d={Icons.download} size={16} /> Excel Export</Button>
          <Button variant="secondary" onClick={handleExportCSV} disabled={!filtered.length}><Icon d={Icons.download} size={16} /> CSV</Button>
          <Button variant="secondary" onClick={() => window.print()} disabled={!filtered.length}>PDF drucken</Button>
          <Button variant="warning" onClick={handleMarkBilled} disabled={!unbilledFiltered.length}><Icon d={Icons.lock} size={16} /> {unbilledFiltered.length} Einträge abrechnen</Button>
        </div>
      </Card>

      {Object.keys(byProject).length > 0 && (
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-text mb-4">Zusammenfassung</h3>
          <div className="space-y-4">
            {Object.entries(byProject).map(([pid, data]) => {
              const proj = projects.find((p) => p.id === pid);
              return (
                <div key={pid} className="border-b border-white/5 pb-3">
                  <div className="flex justify-between">
                    <span className="font-medium text-text">{projectLabel(proj)}</span>
                    <div className="font-semibold font-mono tabular-nums text-signal">{formatDecimal(data.hours)}h · {formatDecimal(data.hours / 8)} Tage · {formatEUR(data.amount)}</div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {Object.entries(data.byActivity).map(([act, hrs]) => <span key={act} className="text-xs bg-white/10 text-text-dim px-2 py-0.5 rounded">{act}: {formatDecimal(hrs)}h</span>)}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card>
        {!filtered.length ? <p className="text-sm text-text-muted py-12 text-center">Keine Einträge im gewählten Zeitraum.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate/20 text-left text-text-dim">
                <th className="px-2.5 py-2 font-medium">Status</th><th className="px-2.5 py-2 font-medium">Datum</th><th className="px-2.5 py-2 font-medium">Kunde – Projekt</th>
                <th className="px-2.5 py-2 font-medium">Tätigkeit</th><th className="px-2.5 py-2 font-medium">Beschreibung</th>
                <th className="px-2.5 py-2 font-medium">Von</th><th className="px-2.5 py-2 font-medium">Bis</th>
                <th className="px-2.5 py-2 font-medium text-right">Stunden</th><th className="px-2.5 py-2 font-medium text-right">Tage</th>
                <th className="px-2.5 py-2 font-medium text-right">Tagessatz</th><th className="px-2.5 py-2 font-medium text-right">Betrag</th>
              </tr></thead>
              <tbody>
                {filtered.map((e) => {
                  const proj = projects.find((p) => p.id === e.projectId);
                  return (
                    <tr key={e.id} className={`border-b border-white/5 ${e.billed ? "bg-success/5" : ""}`}>
                      <td className="px-2.5 py-2">{e.billed ? <Badge color="green"><Icon d={Icons.lock} size={10} /> Abgerechnet</Badge> : <Badge color="amber">Offen</Badge>}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap font-mono">{formatDate(e.date)}</td>
                      <td className="px-2.5 py-2 text-text"><div className="max-w-[200px] truncate" title={projectLabel(proj)}>{projectLabel(proj)}</div></td>
                      <td className="px-2.5 py-2 text-text-dim"><div className="max-w-[140px] truncate" title={e.activity}>{e.activity}</div></td>
                      <td className="px-2.5 py-2 text-text-dim"><div className="max-w-[220px] truncate" title={e.description}>{e.description}</div></td>
                      <td className="px-2.5 py-2 font-mono">{e.startTime}</td><td className="px-2.5 py-2 font-mono">{e.endTime}</td>
                      <td className="px-2.5 py-2 text-right font-medium font-mono tabular-nums text-text">{formatDecimal(e.durationHours || 0)}</td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums text-text-dim">{formatDecimal((e.durationHours || 0) / 8)}</td>
                      <td className="px-2.5 py-2 text-right whitespace-nowrap font-mono tabular-nums text-text-dim">{formatEUR(rateFor(e))}</td>
                      <td className="px-2.5 py-2 text-right whitespace-nowrap font-mono tabular-nums text-text">{formatEUR(amountFor(e))}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr className="bg-signal/10 font-semibold text-signal">
                <td className="px-2.5 py-2" colSpan={7}>Gesamtsumme</td>
                <td className="px-2.5 py-2 text-right font-mono tabular-nums">{formatDecimal(totalHours)}h</td>
                <td className="px-2.5 py-2 text-right font-mono tabular-nums">{formatDecimal(totalDays)}</td>
                <td className="px-2.5 py-2"></td>
                <td className="px-2.5 py-2 text-right whitespace-nowrap font-mono tabular-nums">{formatEUR(totalAmount)}</td>
              </tr></tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
