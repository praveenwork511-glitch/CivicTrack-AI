import { useState } from "react";
import HolographicCity from "./HolographicCity";
import "./LaunchCommandCenter.css";

type TabId = "command" | "lab" | "intelligence" | "verify" | "analytics";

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

interface Props {
  activeTab: TabId;
  events: CivicEvent[];
  detectionsCount: number;
  verifiedEvents: number;
  criticalCount: number;
  majorCount: number;
  minorCount: number;
  healthOnline: boolean;
  clock: string;
  reducedMotion: boolean;
  onToggleMotion: () => void;
  onNavigate: (tab: TabId) => void;
  children?: React.ReactNode;
}

export default function LaunchCommandCenter(props: Props) {
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [selectedEvent, setSelectedEvent] = useState<CivicEvent | null>(null);

  const filteredEvents =
    categoryFilter === "all" ? props.events : props.events.filter((e) => e.category === categoryFilter);

  return (
    <div className="lcc-root">
      <header className="lcc-nav">
        <div className="lcc-brand">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 2L20 7v10l-8 5-8-5V7l8-5z" stroke="#19D5F2" strokeWidth="1.8" />
            <circle cx="12" cy="12" r="3" fill="#397BFF" />
          </svg>
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.95rem", letterSpacing: "0.04em" }}>CIVICTRACK AI</div>
            <div style={{ fontSize: "0.72rem", color: "#94a3b8" }}>Launch Command Center</div>
          </div>
        </div>

        <nav className="lcc-nav-links" aria-label="Modules">
          {(
            [
              ["command", "Command"],
              ["lab", "AI Detection Lab"],
              ["intelligence", "Intelligence"],
              ["verify", "Verification"],
              ["analytics", "Analytics"],
            ] as [TabId, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              className="lcc-nav-btn"
              onClick={() => props.onNavigate(id)}
              style={
                props.activeTab === id
                  ? { color: "#19d5f2", borderColor: "#19d5f2", background: "rgba(25, 213, 242, 0.1)" }
                  : undefined
              }
            >
              {label}
            </button>
          ))}
        </nav>

        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", fontSize: "0.8rem" }}>
          <button className="lcc-nav-btn" onClick={props.onToggleMotion}>
            {props.reducedMotion ? "Motion: Reduced" : "Motion: Full"}
          </button>
          <span style={{ color: "#94a3b8" }}>{props.clock}</span>
          <span style={{ color: props.healthOnline ? "#10b981" : "#ef4444", fontWeight: 600 }}>
            {props.healthOnline ? "Live Monitoring" : "Backend Offline"}
          </span>
        </div>
      </header>

      <main className="lcc-container">
        {props.activeTab !== "command" ? (
          props.children
        ) : (
          <>
            {/* Hero + 3D Bengaluru Digital Twin */}
        <section className="lcc-hero">
          <div>
            <div style={{ fontSize: "0.75rem", letterSpacing: "0.14em", color: "#19d5f2", marginBottom: "0.75rem" }}>
              BENGALURU URBAN INTELLIGENCE
            </div>
            <h1 style={{ margin: 0, fontSize: "clamp(2rem, 3.5vw, 2.9rem)", lineHeight: 1.15, fontWeight: 700 }}>
              Intelligence for a Better Bengaluru.
            </h1>
            <p style={{ color: "#94a3b8", lineHeight: 1.6, marginTop: "1rem", maxWidth: 520 }}>
              An AI-powered civic intelligence platform that detects urban issues, predicts emerging risks, and
              enables faster civic response.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "1.5rem" }}>
              <button className="lcc-btn-primary" onClick={() => props.onNavigate("command")}>
                Explore Command Center
              </button>
              <button className="lcc-btn-secondary" onClick={() => props.onNavigate("intelligence")}>
                View Live Intelligence
              </button>
            </div>
          </div>

          <div className="lcc-surface">
            <HolographicCity events={props.events} reducedMotion={props.reducedMotion} />
          </div>
        </section>

        {/* Live Intelligence KPIs */}
        <section className="lcc-kpi-grid" aria-label="Key Metrics">
          <div className="lcc-elevated" style={{ borderLeft: "3px solid #19d5f2" }}>
            <div style={{ fontSize: "0.8rem", color: "#94a3b8" }}>Total Detected Issues</div>
            <div style={{ fontSize: "1.9rem", fontWeight: 700, marginTop: "0.3rem" }}>{props.detectionsCount}</div>
          </div>
          <div className="lcc-elevated" style={{ borderLeft: "3px solid #397bff" }}>
            <div style={{ fontSize: "0.8rem", color: "#94a3b8" }}>Active Incidents</div>
            <div style={{ fontSize: "1.9rem", fontWeight: 700, marginTop: "0.3rem" }}>{props.events.length}</div>
          </div>
          <div className="lcc-elevated" style={{ borderLeft: "3px solid #10b981" }}>
            <div style={{ fontSize: "0.8rem", color: "#94a3b8" }}>Verified Incidents</div>
            <div style={{ fontSize: "1.9rem", fontWeight: 700, marginTop: "0.3rem" }}>{props.verifiedEvents}</div>
          </div>
          <div className="lcc-elevated" style={{ borderLeft: "3px solid #ef4444" }}>
            <div style={{ fontSize: "0.8rem", color: "#94a3b8" }}>Critical Issues</div>
            <div style={{ fontSize: "1.9rem", fontWeight: 700, marginTop: "0.3rem" }}>{props.criticalCount}</div>
          </div>
        </section>

        {/* Incident Activity Feed */}
        <section className="lcc-surface">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Incident Activity Feed</h2>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All Categories</option>
              <option value="D40">Road Damage (Pothole)</option>
              <option value="waterlogging">Waterlogging</option>
              <option value="overflowing_bin">Garbage Accumulation</option>
            </select>
          </div>

          {filteredEvents.length === 0 ? (
            <p style={{ color: "#94a3b8", margin: 0 }}>
              No civic incidents recorded yet. Upload road footage in AI Detection Lab to begin monitoring.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "0.5rem" }}>
              {filteredEvents.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => setSelectedEvent(ev)}
                  style={{
                    textAlign: "left",
                    background: "#111c2e",
                    border: "1px solid #1e293b",
                    borderRadius: 8,
                    padding: "0.75rem 1rem",
                    color: "#f1f5f9",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                  }}
                >
                  <span>
                    <strong>{ev.category}</strong> — ({ev.latitude.toFixed(4)}, {ev.longitude.toFixed(4)})
                  </span>
                  <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>
                    Severity {ev.severity} • Priority {ev.priority} • {ev.status}
                  </span>
                </button>
              ))}
            </div>
          )}

          {selectedEvent && (
            <div className="lcc-elevated" style={{ marginTop: "1rem", borderColor: "#19d5f2" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>Selected Incident: {selectedEvent.category}</strong>
                <button className="lcc-nav-btn" onClick={() => setSelectedEvent(null)}>Close</button>
              </div>
              <div style={{ color: "#94a3b8", fontSize: "0.85rem", marginTop: "0.4rem" }}>
                Location: {selectedEvent.latitude.toFixed(5)}, {selectedEvent.longitude.toFixed(5)} • Status:{" "}
                {selectedEvent.status} • Confidence: {(selectedEvent.confidence * 100).toFixed(1)}%
              </div>
            </div>
          )}
        </section>
          </>
        )}
      </main>
    </div>
  );
}
