import { useEffect, useState } from "react";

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
  { id: "verify", label: "Verification" },
  { id: "analytics", label: "Analytics" },
];

export default function App() {
  const [tab, setTab] = useState<TabId>("command");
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
      .then((d) => d && setHealth(d))
      .catch(() => {});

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
      setLabStatus(`Uploaded ${media.id}. Starting frame extraction...`);

      const jobRes = await fetch("/api/v1/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ media_id: media.id, sample_fps: 1.0 }),
      });
      if (!jobRes.ok) {
        setLabStatus(`Job creation failed (${jobRes.status})`);
        return;
      }

      setLabStatus(`Job queued for ${media.id}. Run ${engine} inference once frames are ready.`);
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

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "1rem 1.5rem",
          borderBottom: "1px solid #1e293b",
          background: "#0f172a",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.25rem", color: "#38bdf8" }}>
            CivicTrack AI 2.0 — Bengaluru Command Center
          </h1>
          <small style={{ color: "#94a3b8" }}>
            Autonomous Civic Intelligence &amp; Infrastructure Monitoring
          </small>
        </div>
        <span style={{ fontSize: "0.85rem", color: health ? "#4ade80" : "#f87171" }}>
          {health ? `● ${health.service} ${health.version}` : "● Backend Offline"}
        </span>
      </header>

      <nav
        style={{
          display: "flex",
          gap: "0.5rem",
          padding: "0.75rem 1.5rem",
          borderBottom: "1px solid #1e293b",
          background: "#0b1120",
        }}
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: "0.5rem 1rem",
              borderRadius: 8,
              border: "1px solid",
              borderColor: tab === t.id ? "#38bdf8" : "#1e293b",
              background: tab === t.id ? "#1e293b" : "transparent",
              color: tab === t.id ? "#38bdf8" : "#94a3b8",
            }}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main style={{ padding: "1.5rem", maxWidth: 1200, width: "100%", margin: "0 auto", flex: 1 }}>
        {tab === "command" && (
          <div style={{ display: "grid", gap: "1rem" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem" }}>
              <Card title="Active Civic Events" value={String(events.length)} />
              <Card title="Total AI Detections" value={String(detections.length)} />
              <Card
                title="Verified Events"
                value={String(events.filter((e) => e.status === "verified").length)}
              />
            </div>
            <section style={panelStyle}>
              <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>Bengaluru GIS Event Feed</h2>
              {events.length === 0 ? (
                <p style={{ color: "#94a3b8" }}>No civic events ingested yet.</p>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} style={rowStyle}>
                    <span>
                      <strong>{ev.category}</strong> ({ev.latitude.toFixed(4)}, {ev.longitude.toFixed(4)})
                    </span>
                    <span>
                      Priority: <strong>{ev.priority}</strong> | Obs: {ev.observation_count} | {ev.status}
                    </span>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {tab === "lab" && (
          <section style={panelStyle}>
            <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>AI Detection Laboratory</h2>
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
            {labStatus && <p style={{ color: "#38bdf8", marginTop: "0.75rem" }}>{labStatus}</p>}
            <h3 style={{ marginTop: "1.5rem", fontSize: "0.95rem" }}>Recent Detections</h3>
            {detections.slice(0, 15).map((d) => (
              <div key={d.id} style={rowStyle}>
                <span>{d.damage_class}</span>
                <span>Confidence: {(d.confidence * 100).toFixed(1)}%</span>
              </div>
            ))}
          </section>
        )}

        {tab === "intelligence" && (
          <section style={panelStyle}>
            <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>Civic Intelligence Clusters</h2>
            {events.map((ev) => (
              <div key={ev.id} style={rowStyle}>
                <span>
                  <strong>{ev.category}</strong> — {ev.observation_count} observations
                </span>
                <span>
                  Priority {ev.priority} | Confidence {(ev.confidence * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </section>
        )}

        {tab === "verify" && (
          <section style={panelStyle}>
            <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>Human Verification Queue</h2>
            {events.map((ev) => (
              <div key={ev.id} style={rowStyle}>
                <span>
                  <strong>{ev.category}</strong> | Priority {ev.priority} | Status: {ev.status}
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
            ))}
          </section>
        )}

        {tab === "analytics" && (
          <section style={panelStyle}>
            <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>Analytics &amp; Model Performance</h2>
            <p style={{ color: "#94a3b8" }}>
              Total Events: {events.length} | Open: {events.filter((e) => e.status === "open").length} | Verified:{" "}
              {events.filter((e) => e.status === "verified").length} | Rejected:{" "}
              {events.filter((e) => e.status === "rejected").length}
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

function Card({ title, value }: { title: string; value: string }) {
  return (
    <div style={panelStyle}>
      <div style={{ color: "#94a3b8", fontSize: "0.85rem" }}>{title}</div>
      <div style={{ fontSize: "1.75rem", fontWeight: 700, marginTop: "0.25rem", color: "#f8fafc" }}>{value}</div>
    </div>
  );
}

const panelStyle: React.CSSProperties = {
  background: "#111827",
  border: "1px solid #1f2937",
  borderRadius: 12,
  padding: "1.25rem",
};

const rowStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "0.65rem 0",
  borderBottom: "1px solid #1e293b",
};

const primaryBtnStyle: React.CSSProperties = {
  background: "#0284c7",
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "0.5rem 0.9rem",
};

const dangerBtnStyle: React.CSSProperties = {
  background: "#dc2626",
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "0.5rem 0.9rem",
};
