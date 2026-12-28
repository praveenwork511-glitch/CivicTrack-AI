import { useEffect, useRef, useState } from "react";

interface Chapter {
  num: string;
  id: string;
  title: string;
  headline: string[];
  description: string;
  cta?: string;
}

const CHAPTERS: Chapter[] = [
  {
    num: "01",
    id: "awakening",
    title: "AWAKENING",
    headline: ["Cities are growing.", "Can we see what they're becoming?"],
    description:
      "CivicTrack AI transforms urban infrastructure data into actionable intelligence, helping Bengaluru identify problems before they become bigger challenges.",
    cta: "EXPLORE THE CITY",
  },
  {
    num: "02",
    id: "challenge",
    title: "THE URBAN CHALLENGE",
    headline: ["Every street tells a story.", "But not every problem gets noticed."],
    description:
      "Road damage and potholes, garbage accumulation, and urban waterlogging often go unreported until they disrupt entire corridors.",
  },
  {
    num: "03",
    id: "perception",
    title: "AI PERCEPTION",
    headline: ["From raw visual data", "to intelligent detection."],
    description:
      "RoadWatch, DrainWatch, and WasteWatch analyze dashcam and authorized CCTV frames with bounding boxes, segmentation masks, and confidence scores.",
  },
  {
    num: "04",
    id: "digital-twin",
    title: "DIGITAL TWIN",
    headline: ["Every problem has a place.", "Every place deserves attention."],
    description:
      "Detections are anchored to Bengaluru's road network and ward geometry in PostGIS, linking every observation to a physical location.",
  },
  {
    num: "05",
    id: "prioritization",
    title: "INTELLIGENT PRIORITIZATION",
    headline: ["Detection is only the beginning.", "Intelligence drives action."],
    description:
      "Spatial clustering groups repeat sightings within 25 meters and ranks civic events using an explainable severity, recurrence, and confidence formula.",
  },
  {
    num: "06",
    id: "transformation",
    title: "TRANSFORMATION",
    headline: ["From reactive responses", "to proactive cities."],
    description:
      "Human-verified events flow into maintenance workflows with before-and-after repair evidence and full audit history.",
  },
  {
    num: "07",
    id: "mission-control",
    title: "MISSION CONTROL",
    headline: ["Real-time operations.", "Built for urban authorities."],
    description:
      "Seamless transition from spatial intelligence into the live CivicTrack AI Command Center connected to FastAPI and PostgreSQL/PostGIS.",
  },
  {
    num: "08",
    id: "enter",
    title: "ENTER CIVICTRACK AI",
    headline: ["Let's build cities", "that think ahead."],
    description: "Launch the live Bengaluru Autonomous Civic Intelligence Command Center.",
    cta: "ENTER CIVICTRACK AI",
  },
];

export default function CinematicLanding({
  onEnterApp,
  reducedMotion,
}: {
  onEnterApp: () => void;
  reducedMotion: boolean;
}) {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const prog = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setScrollProgress(prog);
      const idx = Math.min(CHAPTERS.length - 1, Math.floor(prog * CHAPTERS.length));
      setActiveIdx(idx);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const nodes = Array.from({ length: 65 }, (_, i) => ({
      x: ((i * 137) % 1000) / 1000 - 0.5,
      y: ((i * 251) % 1000) / 1000 - 0.5,
      z: ((i * 89) % 1000) / 1000 - 0.5,
    }));

    const render = () => {
      const w = (canvas.width = window.innerWidth);
      const h = (canvas.height = window.innerHeight);
      ctx.clearRect(0, 0, w, h);

      const angle = reducedMotion ? 0.5 : 0.4 + scrollProgress * Math.PI * 1.5;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const scale = Math.min(w, h) * (0.55 + scrollProgress * 0.25);

      const projected = nodes.map((n) => {
        const rx = n.x * cos - n.z * sin;
        const rz = n.x * sin + n.z * cos;
        const p = 1.6 / (1.8 + rz);
        return {
          px: w * 0.55 + rx * scale * p,
          py: h * 0.5 + n.y * scale * p,
          alpha: Math.max(0.15, Math.min(0.9, p * 0.6)),
        };
      });

      // Glowing blue particle-network connections
      ctx.lineWidth = 0.8;
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const dx = projected[i].px - projected[j].px;
          const dy = projected[i].py - projected[j].py;
          const dist = Math.hypot(dx, dy);
          if (dist < 130) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - dist / 130) * 0.28})`;
            ctx.beginPath();
            ctx.moveTo(projected[i].px, projected[i].py);
            ctx.lineTo(projected[j].px, projected[j].py);
            ctx.stroke();
          }
        }
      }

      for (const pt of projected) {
        ctx.fillStyle = `rgba(56, 189, 248, ${pt.alpha})`;
        ctx.beginPath();
        ctx.arc(pt.px, pt.py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    render();
  }, [scrollProgress, reducedMotion]);

  const jumpToChapter = (idx: number) => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: (idx / (CHAPTERS.length - 1)) * maxScroll, behavior: "smooth" });
  };

  const chapter = CHAPTERS[activeIdx];

  return (
    <div style={{ background: "#030507", color: "#f8fafc", minHeight: `${CHAPTERS.length * 100}vh` }}>
      {/* Pinned Cinematic Viewport */}
      <div
        style={{
          position: "fixed",
          inset: "12px",
          borderRadius: 18,
          border: "1px solid rgba(56, 189, 248, 0.22)",
          background: "#030507",
          overflow: "hidden",
          boxShadow: "0 0 50px rgba(0, 0, 0, 0.9)",
        }}
      >
        <video
          autoPlay
          muted
          loop
          playsInline
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.2,
            pointerEvents: "none",
          }}
        >
          <source
            src="https://assets.mixkit.co/videos/preview/mixkit-aerial-view-of-city-traffic-at-night-11-large.mp4"
            type="video/mp4"
          />
        </video>

        <canvas
          ref={canvasRef}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
        />

        {/* Minimal Top Navigation */}
        <header
          style={{
            position: "relative",
            zIndex: 5,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "1.25rem 2rem",
          }}
        >
          <span style={{ fontSize: "0.78rem", letterSpacing: "0.2em", fontWeight: 600, color: "#f8fafc" }}>
            CIVICTRACK AI
          </span>
          <button
            onClick={onEnterApp}
            style={{
              background: "transparent",
              border: "1px solid rgba(56, 189, 248, 0.4)",
              color: "#38bdf8",
              padding: "0.4rem 0.9rem",
              borderRadius: 4,
              fontSize: "0.72rem",
              letterSpacing: "0.14em",
            }}
          >
            LAUNCH COMMAND CENTER
          </button>
        </header>

        {/* Left-aligned Editorial Content */}
        <div
          style={{
            position: "relative",
            zIndex: 5,
            maxWidth: 560,
            padding: "4rem 2rem 2rem",
          }}
        >
          <div style={{ fontSize: "0.72rem", letterSpacing: "0.18em", color: "#38bdf8", marginBottom: "0.9rem" }}>
            FRAME {chapter.num} — {chapter.title}
          </div>
          <h1 style={{ margin: 0, fontSize: "clamp(1.8rem, 3.4vw, 2.85rem)", fontWeight: 300, lineHeight: 1.18 }}>
            {chapter.headline.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </h1>
          <p style={{ color: "#94a3b8", fontSize: "0.98rem", lineHeight: 1.6, marginTop: "1.1rem" }}>
            {chapter.description}
          </p>
          {chapter.cta && (
            <button
              onClick={chapter.num === "08" ? onEnterApp : () => jumpToChapter(1)}
              style={{
                marginTop: "1.25rem",
                background: "rgba(56, 189, 248, 0.14)",
                border: "1px solid #38bdf8",
                color: "#f8fafc",
                padding: "0.65rem 1.35rem",
                borderRadius: 4,
                fontSize: "0.75rem",
                letterSpacing: "0.16em",
              }}
            >
              {chapter.cta}
            </button>
          )}
        </div>

        {/* Right-side Vertical Chapter Navigation */}
        <nav
          aria-label="Chapters"
          style={{
            position: "absolute",
            right: "1.5rem",
            top: "50%",
            transform: "translateY(-50%)",
            zIndex: 6,
            display: "flex",
            flexDirection: "column",
            gap: "0.6rem",
          }}
        >
          {CHAPTERS.map((c, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={c.id}
                onClick={() => jumpToChapter(idx)}
                title={`${c.num} ${c.title}`}
                style={{
                  background: "transparent",
                  border: "none",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  color: active ? "#38bdf8" : "#475569",
                  fontSize: "0.7rem",
                  letterSpacing: "0.12em",
                  padding: "0.15rem",
                }}
              >
                <span>{c.num}</span>
                <span
                  style={{
                    width: active ? 22 : 10,
                    height: 2,
                    background: active ? "#38bdf8" : "#334155",
                    boxShadow: active ? "0 0 8px #38bdf8" : "none",
                    transition: "all 0.2s ease",
                  }}
                />
              </button>
            );
          })}
        </nav>

        {/* Bottom-left Chapter & Bottom-right Scroll Indicator */}
        <div
          style={{
            position: "absolute",
            bottom: "1.25rem",
            left: "2rem",
            right: "2rem",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "0.7rem",
            letterSpacing: "0.16em",
            color: "#64748b",
            zIndex: 5,
          }}
        >
          <span>
            {chapter.num} / {chapter.title}
          </span>
          <span>SCROLL TO EXPLORE ↓</span>
        </div>
      </div>
    </div>
  );
}
