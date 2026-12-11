import { useEffect, useState } from "react";
import HolographicCity from "./components/HolographicCity";

type TabId = "command" | "lab" | "intelligence" | "verify" | "analytics";

interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
}

interface CivicEvent {
  id: string;
  category: string;
  latitude: number;
  longitude: number;
  severity: number;
  confidence: number;
  priority: number;
  observation_count: number;
  status: string;
  created_at?: string;
}

interface DetectionItem {
  id: string;
  frame_id: string;
  damage_class: string;
  confidence: number;
  bbox: { x1: number; y1: number; x2: number; y2: number };
}

const TABS: { id: TabId; label: string }[] = [
  { id: "command", label: "City Command Center" },
  { id: "lab", label: "AI Detection Lab" },
  { id: "intelligence", label: "Civic Intelligence" },
  { id: "verify", label: "Verification & Maintenance" },
  { id: "analytics", label: "Analytics & Reports" },
];

export default function App() {
  const [tab, setTab] = useState<TabId>("command");
  const [cityView, setCityView] = useState<"3d" | "2d">("3d");
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [clock, setClock] = useState<string>(() => new Date().toLocaleTimeString());

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [events, setEvents] = useState<CivicEvent[]>([]);
  const [detections, setDetections] = useState<DetectionItem[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [engine, setEngine] = useState<"roadwatch" | "drainwatch" | "wastewatch">("roadwatch");
  const [labStatus, setLabStatus] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);

  const refreshData = () => {
    fetch("/api/v1/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setHealth(d))
      .catch(() => setHealth(null));

    fetch("/api/v1/events")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setEvents(d))
      .catch(() => {});

    fetch("/api/v1/detections?limit=50")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setDetections(d))
      .catch(() => {});
  };

  useEffect(() => {
    refreshData();
    const timer = setInterval(() => setClock(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleUploadAndRun = async () => {
    if (!selectedFile || busy) return;
    setBusy(true);
    setLabStatus("Uploading media...");
    try {
      const form = new FormData();
      form.append("file", selectedFile);

      const upRes = await fetch("/api/v1/media/upload", { method: "POST", body: form });
      if (!upRes.ok) {
        setLabStatus(`Upload failed (${upRes.status})`);
        return;
      }
      const media = await upRes.json();
      setLabStatus(`Uploaded ${media.id}. Extracting frames...`);

      const jobRes = await fetch("/api/v1/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ media_id: media.id, sample_fps: 1.0, run_inline: true }),
      });
      if (!jobRes.ok) {
        setLabStatus(`Job creation failed (${jobRes.status})`);
        return;
      }

      setLabStatus(`Frame extraction queued for ${media.id}. Engine selected: ${engine}.`);
      refreshData();
    } catch (err) {
      setLabStatus(`Error: ${err instanceof Error ? err.message : "Network error"}`);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (eventId: string, decision: "approved" | "rejected") => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/events/${eventId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewer_name: "Bengaluru Ops Admin", decision }),
      });
      if (res.ok) refreshData();
    } finally {
      setBusy(false);
    }
  };

  const filteredEvents =
    categoryFilter === "all" ? events : events.filter((e) => e.category === categoryFilter);

  const openEvents = events.filter((e) => e.status === "open").length;
  const verifiedEvents = events.filter((e) => e.status === "verified").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          padding: "1rem 1.5rem",
          borderBottom: "1px solid rgba(0, 217, 255, 0.16)",
          background: "rgba(5, 11, 24, 0.9)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: "linear-gradient(135deg, #00d9ff, #1677ff)",
              display: "grid",
              placeItems: "center",
              boxShadow: "0 0 18px rgba(0, 217, 255, 0.45)",
              color: "#050b18",
              fontWeight: 800,
              fontSize: "1.1rem",
            }}
          >
            📍
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.2rem", color: "#eaf4ff", fontWeight: 700 }}>
              CivicTrack AI
            </h1>
            <small style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>
              Bengaluru Command Center
            </small>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", fontSize: "0.82rem" }}>
          <button
            onClick={() => setReducedMotion((v) => !v)}
            style={{
              background: "transparent",
              border: "1px solid rgba(0, 217, 255, 0.25)",
              color: "var(--text-muted)",
              borderRadius: 999,
              padding: "0.25rem 0.65rem",
              fontSize: "0.75rem",
            }}
          >
            {reducedMotion ? "Motion: Reduced" : "Motion: Full"}
          </button>
          <span style={{ color: "var(--text-muted)" }}>{clock}</span>
          <span
            style={{
              padding: "0.25rem 0.7rem",
              borderRadius: 999,
              background: health ? "rgba(0, 245, 200, 0.15)" : "rgba(255, 70, 90, 0.15)",
              border: `1px solid ${health ? "rgba(0, 245, 200, 0.45)" : "rgba(255, 70, 90, 0.45)"}`,
              color: health ? "var(--turquoise)" : "var(--red)",
              fontWeight: 600,
            }}
          >
            {health ? "● Live" : "● Offline"}
          </span>
        </div>
      </header>

      <div style={{ display: "flex", justifyContent: "center", padding: "0.9rem 1rem 0" }}>
        <nav
          style={{
            display: "inline-flex",
            gap: "0.35rem",
            flexWrap: "wrap",
            padding: "0.35rem",
            borderRadius: 999,
            background: "rgba(16, 29, 50, 0.75)",
            border: "1px solid rgba(0, 217, 255, 0.22)",
          }}
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  padding: "0.45rem 1rem",
                  borderRadius: 999,
                  border: "none",
                  background: active ? "linear-gradient(135deg, #00d9ff, #1677ff)" : "transparent",
                  color: active ? "#050b18" : "var(--text-muted)",
                  fontWeight: active ? 700 : 500,
                  boxShadow: active ? "0 0 16px rgba(0, 217, 255, 0.35)" : "none",
                }}
              >
                {t.label}
              </button>
            );
          })}
        </nav>
      </div>

      <main style={{ padding: "1.5rem", maxWidth: 1240, width: "100%", margin: "0 auto", flex: 1 }}>
        {tab === "command" && (
          <div style={{ display: "grid", gap: "1.25rem" }}>
            <section className="holo-panel" style={{ padding: "1.25rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                <span style={{ fontSize: "0.85rem", color: "var(--cyan)", fontWeight: 600 }}>
                  Bengaluru Holographic View
                </span>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    onClick={() => setCityView("3d")}
                    style={cityView === "3d" ? activePill : inactivePill}
                  >
                    3D City View
                  </button>
                  <button
                    onClick={() => setCityView("2d")}
                    style={cityView === "2d" ? activePill : inactivePill}
                  >
                    2D GIS Feed
                  </button>
                </div>
              </div>

              {cityView === "3d" ? (
                <HolographicCity events={events} reducedMotion={reducedMotion} />
              ) : (
                <div>
                  {events.length === 0 ? (
                    <p style={{ color: "var(--text-muted)" }}>No civic events ingested yet.</p>
                  ) : (
                    events.map((ev) => (
                      <div key={ev.id} style={rowStyle}>
                        <span>
                          <strong>{ev.category}</strong> ({ev.latitude.toFixed(4)}, {ev.longitude.toFixed(4)})
                        </span>
                        <span>
                          Priority <strong>{ev.priority}</strong> • {ev.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem" }}>
              <GaugeCard title="Active Events" value={events.length} color="#00d9ff" icon="🛣️" />
              <GaugeCard title="AI Detections" value={detections.length} color="#00f5c8" icon="🧠" />
              <GaugeCard title="Verified Events" value={verifiedEvents} color="#ffb020" icon="✓" />
            </div>

            <section className="holo-panel" style={{ padding: "1.25rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <h2 style={{ margin: 0, fontSize: "1rem" }}>Live Civic Event Feed</h2>
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="all">All Categories</option>
                  <option value="D40">Pothole (D40)</option>
                  <option value="waterlogging">Waterlogging</option>
                  <option value="overflowing_bin">Overflowing Bin</option>
                </select>
              </div>
              {filteredEvents.length === 0 ? (
                <p style={{ color: "var(--text-muted)", margin: 0 }}>
                  No events match the current filter. Upload media in AI Detection Lab to begin.
                </p>
              ) : (
                filteredEvents.map((ev) => (
                  <div key={ev.id} style={rowStyle}>
                    <span>
                      <strong>{ev.category}</strong> • ({ev.latitude.toFixed(4)}, {ev.longitude.toFixed(4)})
                    </span>
                    <span style={{ color: "var(--text-muted)" }}>
                      Conf {(ev.confidence * 100).toFixed(1)}% • Priority{" "}
                      <strong style={{ color: "var(--cyan)" }}>{ev.priority}</strong> • {ev.status}
                    </span>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {tab === "lab" && (
          <section className="holo-panel" style={{ padding: "1.25rem" }}>
            <h2 style={{ marginTop: 0, fontSize: "1.05rem", color: "var(--cyan)" }}>AI Detection Laboratory</h2>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
              <input
                type="file"
                accept="video/*,image/*"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
              <select value={engine} onChange={(e) => setEngine(e.target.value as typeof engine)}>
                <option value="roadwatch">RoadWatch AI (Potholes &amp; Cracks)</option>
                <option value="drainwatch">DrainWatch AI (Waterlogging)</option>
                <option value="wastewatch">WasteWatch AI (Garbage)</option>
              </select>
              <button onClick={handleUploadAndRun} disabled={busy} style={primaryBtnStyle}>
                {busy ? "Working..." : "Upload & Extract Frames"}
              </button>
            </div>
            {labStatus && <p style={{ color: "var(--turquoise)", marginTop: "0.75rem" }}>{labStatus}</p>}
            <h3 style={{ marginTop: "1.5rem", fontSize: "0.95rem" }}>Recent Detections</h3>
            {detections.length === 0 ? (
              <p style={{ color: "var(--text-muted)" }}>No detections recorded yet.</p>
            ) : (
              detections.slice(0, 15).map((d) => (
                <div key={d.id} style={rowStyle}>
                  <span>{d.damage_class}</span>
                  <span>Confidence: {(d.confidence * 100).toFixed(1)}%</span>
                </div>
              ))
            )}
          </section>
        )}

        {tab === "intelligence" && (
          <section className="holo-panel" style={{ padding: "1.25rem" }}>
            <h2 style={{ marginTop: 0, fontSize: "1.05rem", color: "var(--cyan)" }}>Civic Intelligence Center</h2>
            {events.length === 0 ? (
              <p style={{ color: "var(--text-muted)" }}>No clustered civic events yet.</p>
            ) : (
              events.map((ev) => (
                <div key={ev.id} style={rowStyle}>
                  <span>
                    <strong>{ev.category}</strong> — {ev.observation_count} observations
                    {ev.observation_count > 1 ? " (Recurring)" : ""}
                  </span>
                  <span>
                    Severity {ev.severity} • Priority {ev.priority} • Conf {(ev.confidence * 100).toFixed(1)}%
                  </span>
                </div>
              ))
            )}
          </section>
        )}

        {tab === "verify" && (
          <section className="holo-panel" style={{ padding: "1.25rem" }}>
            <h2 style={{ marginTop: 0, fontSize: "1.05rem", color: "var(--cyan)" }}>
              Verification &amp; Maintenance
            </h2>
            {events.length === 0 ? (
              <p style={{ color: "var(--text-muted)" }}>No events pending human verification.</p>
            ) : (
              events.map((ev) => (
                <div key={ev.id} style={rowStyle}>
                  <span>
                    <strong>{ev.category}</strong> • Priority {ev.priority} • Status: {ev.status}
                  </span>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button onClick={() => handleVerify(ev.id, "approved")} disabled={busy} style={primaryBtnStyle}>
                      Approve
                    </button>
                    <button onClick={() => handleVerify(ev.id, "rejected")} disabled={busy} style={dangerBtnStyle}>
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {tab === "analytics" && (
          <section className="holo-panel" style={{ padding: "1.25rem" }}>
            <h2 style={{ marginTop: 0, fontSize: "1.05rem", color: "var(--cyan)" }}>Analytics &amp; Reports</h2>
            <p style={{ color: "var(--text-muted)" }}>
              Total Events: {events.length} • Open: {openEvents} • Verified: {verifiedEvents} • Rejected:{" "}
              {events.filter((e) => e.status === "rejected").length}
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

function GaugeCard({
  title,
  value,
  color,
  icon,
}: {
  title: string;
  value: number;
  color: string;
  icon: string;
}) {
  return (
    <div
      className="holo-panel kpi-card"
      style={{
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: 72,
          height: 72,
          borderRadius: "50%",
          border: `4px solid ${color}`,
          boxShadow: `0 0 18px ${color}55`,
          display: "grid",
          placeItems: "center",
          fontSize: "1.5rem",
          marginBottom: "0.65rem",
          background: "rgba(5, 11, 24, 0.7)",
        }}
      >
        {icon}
      </div>
      <div style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>{title}</div>
      <div style={{ fontSize: "1.9rem", fontWeight: 700, marginTop: "0.2rem", color: "#eaf4ff" }}>
        {value}
      </div>
    </div>
  );
}

const rowStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "0.65rem 0",
  borderBottom: "1px solid rgba(145, 169, 197, 0.14)",
};

const activePill: React.CSSProperties = {
  background: "rgba(0, 217, 255, 0.16)",
  color: "var(--cyan)",
  border: "1px solid var(--cyan)",
  borderRadius: 6,
  padding: "0.3rem 0.7rem",
  fontSize: "0.8rem",
};

const inactivePill: React.CSSProperties = {
  background: "transparent",
  color: "var(--text-muted)",
  border: "1px solid rgba(145, 169, 197, 0.25)",
  borderRadius: 6,
  padding: "0.3rem 0.7rem",
  fontSize: "0.8rem",
};

const primaryBtnStyle: React.CSSProperties = {
  background: "linear-gradient(135deg, #00d9ff, #1677ff)",
  color: "#050b18",
  fontWeight: 600,
  border: "none",
  borderRadius: 8,
  padding: "0.5rem 0.95rem",
};

const dangerBtnStyle: React.CSSProperties = {
  background: "#ff465a",
  color: "#fff",
  fontWeight: 600,
  border: "none",
  borderRadius: 8,
  padding: "0.5rem 0.95rem",
};
