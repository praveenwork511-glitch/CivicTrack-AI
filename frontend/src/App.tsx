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

const TABS: { id: TabId; label: string }[] = [
  { id: "command", label: "City Command Center" },
  { id: "lab", label: "AI Detection Lab" },
  { id: "intelligence", label: "Civic Intelligence" },
  { id: "verify", label: "Verification & Maintenance" },
  { id: "analytics", label: "Analytics & Reports" },
];

export default function App() {
  const [showLanding, setShowLanding] = useState<boolean>(true);
  const [tab, setTab] = useState<TabId>("command");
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
  const [scrollY, setScrollY] = useState<number>(0);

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
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearInterval(timer);
      window.removeEventListener("scroll", onScroll);
    };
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

  const filteredEvents =
    categoryFilter === "all" ? events : events.filter((e) => e.category === categoryFilter);

  const openEvents = events.filter((e) => e.status === "open").length;
  const verifiedEvents = events.filter((e) => e.status === "verified").length;
  const criticalCount = events.filter((e) => e.priority >= 75).length;
  const majorCount = events.filter((e) => e.priority >= 50 && e.priority < 75).length;
  const minorCount = events.filter((e) => e.priority > 0 && e.priority < 50).length;

  const scrollTilt = reducedMotion ? 0 : Math.min(8, scrollY * 0.02);
  const scrollScale = reducedMotion ? 1 : Math.max(0.95, 1 - scrollY * 0.00015);
  const scrollProgress = Math.min(100, (scrollY / 600) * 100);

  if (showLanding) {
    return (
      <LaunchCommandCenter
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
        onNavigate={(targetTab) => {
          setTab(targetTab);
          setShowLanding(false);
        }}
      />
    );
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", position: "relative" }}>
      {/* Scroll Progress Bar */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          height: 3,
          width: `${scrollProgress}%`,
          background: "linear-gradient(90deg, #38bdf8, #2dd4bf)",
          zIndex: 50,
          transition: "width 0.08s linear",
        }}
      />
      {/* Ambient Smart-City Background Video */}
      <video
        autoPlay
        muted
        loop
        playsInline
        style={{
          position: "fixed",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          zIndex: 0,
          opacity: 0.18,
          pointerEvents: "none",
        }}
      >
        <source src="https://assets.mixkit.co/videos/preview/mixkit-aerial-view-of-city-traffic-at-night-11-large.mp4" type="video/mp4" />
      </video>
      {/* Left Operations Sidebar */}
      <aside
        style={{
          width: 220,
          background: "#0b1120",
          borderRight: "1px solid #1e293b",
          padding: "1.25rem 0.9rem",
          display: "flex",
          flexDirection: "column",
          gap: "1.25rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "linear-gradient(135deg, rgba(0, 217, 255, 0.2), rgba(22, 119, 255, 0.25))",
              border: "1px solid rgba(0, 217, 255, 0.55)",
              display: "grid",
              placeItems: "center",
              boxShadow: "0 0 14px rgba(0, 217, 255, 0.35)",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
                fill="url(#pinGrad)"
              />
              <circle cx="12" cy="9" r="2.8" fill="#050b18" />
              <defs>
                <linearGradient id="pinGrad" x1="5" y1="2" x2="19" y2="22" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#00f5c8" />
                  <stop offset="1" stopColor="#00d9ff" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.98rem", color: "#eaf4ff" }}>CivicTrack AI</div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>Bengaluru IOC</div>
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  textAlign: "left",
                  padding: "0.6rem 0.85rem",
                  borderRadius: 10,
                  border: "1px solid",
                  borderColor: active ? "rgba(0, 217, 255, 0.55)" : "transparent",
                  background: active ? "rgba(0, 217, 255, 0.14)" : "transparent",
                  color: active ? "var(--cyan)" : "var(--text-muted)",
                  fontWeight: active ? 600 : 500,
                  fontSize: "0.85rem",
                }}
              >
                {t.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", zIndex: 2 }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "0.85rem 1.5rem",
            borderBottom: "1px solid rgba(0, 217, 255, 0.16)",
            background: "rgba(5, 11, 24, 0.85)",
          }}
        >
          <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "#eaf4ff" }}>
            Bengaluru Smart City Integrated Operations Center
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", fontSize: "0.8rem" }}>
            <button
              onClick={() => setReducedMotion((v) => !v)}
              style={{
                background: "transparent",
                border: "1px solid rgba(0, 217, 255, 0.25)",
                color: "var(--text-muted)",
                borderRadius: 999,
                padding: "0.2rem 0.6rem",
                fontSize: "0.75rem",
              }}
            >
              {reducedMotion ? "Motion: Reduced" : "Motion: Full"}
            </button>
            <span style={{ color: "var(--text-muted)" }}>{clock}</span>
            <span
              style={{
                padding: "0.2rem 0.65rem",
                borderRadius: 999,
                background: health ? "rgba(0, 245, 200, 0.15)" : "rgba(255, 70, 90, 0.15)",
                border: `1px solid ${health ? "rgba(0, 245, 200, 0.45)" : "rgba(255, 70, 90, 0.45)"}`,
                color: health ? "var(--turquoise)" : "var(--red)",
                fontWeight: 600,
              }}
            >
              {health ? "● System Stable" : "● Offline"}
            </span>
          </div>
        </header>

        <main style={{ padding: "1.25rem", maxWidth: 1280, width: "100%", margin: "0 auto", flex: 1 }}>
          {tab === "command" && (
            <div style={{ display: "grid", gap: "1rem" }}>
              {/* Incident Severity Breakdown */}
              <section
                className="holo-panel"
                style={{
                  padding: "1.1rem",
                  display: "grid",
                  gap: "0.75rem",
                  transform: `perspective(1100px) rotateX(${scrollTilt}deg)`,
                  transition: "transform 0.1s ease-out",
                }}
              >
                <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--cyan)" }}>
                  Incident Severity Breakdown
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.6rem" }}>
                  <div style={{ background: "rgba(255, 70, 90, 0.18)", border: "1px solid #ff465a", borderRadius: 10, padding: "0.75rem", textAlign: "center" }}>
                    <div style={{ fontSize: "0.75rem", color: "#ff8a98" }}>Critical</div>
                    <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>{criticalCount}</div>
                  </div>
                  <div style={{ background: "rgba(255, 176, 32, 0.18)", border: "1px solid #ffb020", borderRadius: 10, padding: "0.75rem", textAlign: "center" }}>
                    <div style={{ fontSize: "0.75rem", color: "#ffd27d" }}>Major</div>
                    <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>{majorCount}</div>
                  </div>
                  <div style={{ background: "rgba(0, 217, 255, 0.15)", border: "1px solid #00d9ff", borderRadius: 10, padding: "0.75rem", textAlign: "center" }}>
                    <div style={{ fontSize: "0.75rem", color: "#7ceaff" }}>Minor</div>
                    <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>{minorCount}</div>
                  </div>
                </div>
              </section>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "1rem",
                  transform: `perspective(1100px) scale(${scrollScale}) translateZ(${reducedMotion ? 0 : Math.min(24, scrollY * 0.05)}px)`,
                  transition: "transform 0.1s ease-out",
                }}
              >
                <GaugeCard title="Active Events" value={events.length} color="#38bdf8" />
                <GaugeCard title="AI Detections" value={detections.length} color="#2dd4bf" />
                <GaugeCard title="Verified Events" value={verifiedEvents} color="#f59e0b" />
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
    </div>
  );
}

function GaugeCard({
  title,
  value,
  color,
}: {
  title: string;
  value: number;
  color: string;
}) {
  return (
    <div
      className="holo-panel"
      style={{
        padding: "1.15rem",
        borderLeft: `3px solid ${color}`,
      }}
    >
      <div style={{ color: "var(--text-muted)", fontSize: "0.82rem", fontWeight: 500 }}>{title}</div>
      <div style={{ fontSize: "1.85rem", fontWeight: 700, marginTop: "0.35rem", color: "#f8fafc" }}>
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
