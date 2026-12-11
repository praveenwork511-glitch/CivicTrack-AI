import { useEffect, useRef, useState } from "react";

interface CivicEventMarker {
  id: string;
  category: string;
  latitude: number;
  longitude: number;
  priority: number;
  status: string;
}

interface Props {
  events: CivicEventMarker[];
  reducedMotion: boolean;
}

export default function HolographicCity({ events, reducedMotion }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState<number>(1.0);
  const [yaw, setYaw] = useState<number>(0.65);
  const [dragging, setDragging] = useState<boolean>(false);
  const lastX = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let sweep = 0;
    let localYaw = yaw;

    const particles = Array.from({ length: 45 }, (_, i) => ({
      x: ((i * 73) % 700) - 350,
      y: ((i * 41) % 180) + 10,
      z: ((i * 97) % 300) - 150,
      s: (i % 3) + 1,
    }));

    const buildings = Array.from({ length: 40 }, (_, i) => {
      const gx = (i % 8) - 3.5;
      const gz = Math.floor(i / 8) - 2;
      const dist = Math.hypot(gx, gz);
      const skylineBoost = Math.max(0, 52 - dist * 13);
      return {
        x: gx * 36,
        z: gz * 36,
        h: 18 + ((i * 29) % 42) + skylineBoost,
        r: 11 + (i % 3) * 2,
      };
    });

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.7;
      const cos = Math.cos(localYaw);
      const sin = Math.sin(localYaw);

      const project = (x: number, y: number, z: number) => {
        const rx = (x * cos - z * sin) * zoom;
        const rz = (x * sin + z * cos) * zoom;
        const perspective = 650 / (650 + rz * 0.45);
        return {
          px: cx + rx * perspective,
          py: cy + (rz * 0.38 - y * zoom) * perspective,
          rz,
        };
      };

      // Deep radial glow base
      const grad = ctx.createRadialGradient(cx, cy, 15, cx, cy, 260 * zoom);
      grad.addColorStop(0, "rgba(0, 217, 255, 0.32)");
      grad.addColorStop(0.5, "rgba(22, 119, 255, 0.14)");
      grad.addColorStop(1, "rgba(5, 11, 24, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 260 * zoom, 100 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();

      // Radar concentric rings + rotating sweep beam
      [230, 175, 120, 65].forEach((rad, idx) => {
        ctx.strokeStyle = idx === 0 ? "rgba(0, 217, 255, 0.45)" : "rgba(0, 245, 200, 0.22)";
        ctx.lineWidth = idx === 0 ? 1.8 : 1;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad * zoom, rad * 0.38 * zoom, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Radar sweep line
      const sx = cx + Math.cos(sweep) * 230 * zoom;
      const sy = cy + Math.sin(sweep) * 230 * 0.38 * zoom;
      ctx.strokeStyle = "rgba(0, 245, 200, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      // Atmospheric floating particles
      ctx.fillStyle = "rgba(0, 217, 255, 0.35)";
      for (const p of particles) {
        const pt = project(p.x, p.y, p.z);
        ctx.fillRect(pt.px, pt.py, p.s, p.s);
      }

      // Sort buildings back-to-front
      const sorted = buildings
        .map((b) => ({ ...b, depth: project(b.x, 0, b.z).rz }))
        .sort((a, b) => a.depth - b.depth);

      for (const b of sorted) {
        const p10 = project(b.x + b.r, 0, b.z - b.r);
        const p11 = project(b.x + b.r, 0, b.z + b.r);
        const p01 = project(b.x - b.r, 0, b.z + b.r);

        const t00 = project(b.x - b.r, b.h, b.z - b.r);
        const t10 = project(b.x + b.r, b.h, b.z - b.r);
        const t11 = project(b.x + b.r, b.h, b.z + b.r);
        const t01 = project(b.x - b.r, b.h, b.z + b.r);

        ctx.save();
        ctx.shadowColor = "rgba(0, 217, 255, 0.5)";
        ctx.shadowBlur = 10;

        // Top
        ctx.fillStyle = "rgba(0, 217, 255, 0.5)";
        ctx.beginPath();
        ctx.moveTo(t00.px, t00.py);
        ctx.lineTo(t10.px, t10.py);
        ctx.lineTo(t11.px, t11.py);
        ctx.lineTo(t01.px, t01.py);
        ctx.closePath();
        ctx.fill();

        // Left face
        const faceGrad = ctx.createLinearGradient(0, t11.py, 0, p11.py);
        faceGrad.addColorStop(0, "rgba(0, 217, 255, 0.55)");
        faceGrad.addColorStop(1, "rgba(22, 119, 255, 0.12)");
        ctx.fillStyle = faceGrad;
        ctx.beginPath();
        ctx.moveTo(t01.px, t01.py);
        ctx.lineTo(t11.px, t11.py);
        ctx.lineTo(p11.px, p11.py);
        ctx.lineTo(p01.px, p01.py);
        ctx.closePath();
        ctx.fill();

        // Right face
        ctx.fillStyle = "rgba(22, 119, 255, 0.28)";
        ctx.beginPath();
        ctx.moveTo(t11.px, t11.py);
        ctx.lineTo(t10.px, t10.py);
        ctx.lineTo(p10.px, p10.py);
        ctx.lineTo(p11.px, p11.py);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Pulsing vertical beacons for CivicEvents
      events.slice(0, 25).forEach((ev, idx) => {
        const nx = Math.max(-130, Math.min(130, (ev.longitude - 77.5946) * 2000));
        const nz = Math.max(-130, Math.min(130, (ev.latitude - 12.9716) * 2000));
        const base = project(nx, 0, nz);
        const top = project(nx, 65 + (idx % 3) * 15, nz);
        const color = ev.priority >= 70 ? "#FF465A" : ev.priority >= 45 ? "#FFB020" : "#00F5C8";

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(base.px, base.py);
        ctx.lineTo(top.px, top.py);
        ctx.stroke();

        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(top.px, top.py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (!reducedMotion && !dragging) {
        localYaw += 0.003;
        sweep += 0.025;
        animId = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [events, reducedMotion, zoom, yaw, dragging]);

  return (
    <div style={{ position: "relative", width: "100%", height: 340, userSelect: "none" }}>
      <canvas
        ref={canvasRef}
        width={820}
        height={340}
        onMouseDown={(e) => {
          setDragging(true);
          lastX.current = e.clientX;
        }}
        onMouseMove={(e) => {
          if (!dragging) return;
          const dx = e.clientX - lastX.current;
          lastX.current = e.clientX;
          setYaw((y) => y + dx * 0.008);
        }}
        onMouseUp={() => setDragging(false)}
        onMouseLeave={() => setDragging(false)}
        style={{ width: "100%", height: "100%", display: "block", cursor: dragging ? "grabbing" : "grab" }}
      />

      <div
        style={{
          position: "absolute",
          bottom: 10,
          left: 14,
          right: 14,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "0.75rem",
          color: "var(--text-muted)",
        }}
      >
        <span>Drag to rotate • {events.length} Live Civic Beacons</span>
        <div style={{ display: "flex", gap: "0.4rem" }}>
          <button onClick={() => setZoom((z) => Math.min(1.5, z + 0.15))} style={hudBtn}>
            +
          </button>
          <button onClick={() => setZoom((z) => Math.max(0.7, z - 0.15))} style={hudBtn}>
            −
          </button>
          <button
            onClick={() => {
              setZoom(1.0);
              setYaw(0.65);
            }}
            style={hudBtn}
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

const hudBtn: React.CSSProperties = {
  background: "rgba(16, 29, 50, 0.85)",
  color: "#00d9ff",
  border: "1px solid rgba(0, 217, 255, 0.35)",
  borderRadius: 6,
  padding: "0.2rem 0.55rem",
  fontSize: "0.75rem",
};
