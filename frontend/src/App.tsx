import { useEffect, useState } from "react";
import LaunchCommandCenter from "./components/LaunchCommandCenter";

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

export default function App() {
  const [tab, setTab] = useState<TabId>("command");
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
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
        body: JSON.stringify({ media_id: media.id, sample_fps: 1.0, engine, run_inline: true }),
      });
      if (!jobRes.ok) {
        setLabStatus(`Job creation failed (${jobRes.status})`);
        return;
      }
      const job = await jobRes.json();
      setLabStatus(`Processing ${engine} inference (Job ${job.id})...`);

      for (let i = 0; i < 15; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const stRes = await fetch(`/api/v1/jobs/${job.id}`);
        if (!stRes.ok) break;
        const st = await stRes.json();
        if (st.status === "completed") {
          setLabStatus(`Completed ${engine} inference for ${media.id}.`);
          refreshData();
          return;
        }
        if (st.status === "failed") {
          setLabStatus(`Job failed: ${st.error_message || "Unknown error"}`);
          return;
        }
      }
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

  const openEvents = events.filter((e) => e.status === "open").length;
  const verifiedEvents = events.filter((e) => e.status === "verified").length;
  const criticalCount = events.filter((e) => e.priority >= 75).length;
  const majorCount = events.filter((e) => e.priority >= 50 && e.priority < 75).length;
  const minorCount = events.filter((e) => e.priority > 0 && e.priority < 50).length;

  return (
    <LaunchCommandCenter
      activeTab={tab}
      events={events}
      detectionsCount={detections.length}
      verifiedEvents={verifiedEvents}
      criticalCount={criticalCount}
      majorCount={majorCount}
      minorCount={minorCount}
      healthOnline={Boolean(health)}
      clock={clock}
      reducedMotion={reducedMotion}
      onToggleMotion={() => setReducedMotion((v) => !v)}
      onNavigate={(targetTab) => setTab(targetTab)}
    >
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
    </LaunchCommandCenter>
  );
}

const rowStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "0.65rem 0",
  borderBottom: "1px solid rgba(145, 169, 197, 0.14)",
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
