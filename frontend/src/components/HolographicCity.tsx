import { useEffect, useRef } from "react";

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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let angle = 0.65;
    let pulse = 0;

    const buildings = Array.from({ length: 32 }, (_, i) => {
      const gx = (i % 8) - 3.5;
      const gz = Math.floor(i / 8) - 1.5;
      const centerBoost = Math.max(0, 35 - (Math.abs(gx) + Math.abs(gz)) * 7);
      return {
        x: gx * 32,
        z: gz * 34,
        h: 24 + ((i * 23) % 45) + centerBoost,
        r: 10 + (i % 3) * 2,
      };
    });

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.68;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      const project = (x: number, y: number, z: number) => {
        const rx = x * cos - z * sin;
        const rz = x * sin + z * cos;
        return {
          px: cx + rx,
          py: cy + rz * 0.42 - y,
          rz,
        };
      };

      // Glowing circular holographic pedestal
      const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 210);
      grad.addColorStop(0, "rgba(0, 217, 255, 0.35)");
      grad.addColorStop(0.55, "rgba(22, 119, 255, 0.16)");
      grad.addColorStop(1, "rgba(5, 11, 24, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 210, 88, 0, 0, Math.PI * 2);
      ctx.fill();

      // Concentric scanning rings
      [195, 155, 115 + Math.sin(pulse) * 6].forEach((rad, idx) => {
        ctx.strokeStyle = idx === 2 ? "rgba(0, 245, 200, 0.55)" : "rgba(0, 217, 255, 0.35)";
        ctx.lineWidth = idx === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad, rad * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Sort buildings back-to-front by rotated depth
      const sorted = buildings
        .map((b) => ({ ...b, depth: project(b.x, 0, b.z).rz }))
        .sort((a, b) => a.depth - b.depth);

      // Draw 3D extruded holographic prisms
      for (const b of sorted) {
        const p10 = project(b.x + b.r, 0, b.z - b.r);
        const p11 = project(b.x + b.r, 0, b.z + b.r);
        const p01 = project(b.x - b.r, 0, b.z + b.r);

        const t00 = project(b.x - b.r, b.h, b.z - b.r);
        const t10 = project(b.x + b.r, b.h, b.z - b.r);
        const t11 = project(b.x + b.r, b.h, b.z + b.r);
        const t01 = project(b.x - b.r, b.h, b.z + b.r);

        ctx.save();
        ctx.shadowColor = "rgba(0, 217, 255, 0.6)";
        ctx.shadowBlur = 10;

        // Top face
        ctx.fillStyle = "rgba(0, 217, 255, 0.45)";
        ctx.beginPath();
        ctx.moveTo(t00.px, t00.py);
        ctx.lineTo(t10.px, t10.py);
        ctx.lineTo(t11.px, t11.py);
        ctx.lineTo(t01.px, t01.py);
        ctx.closePath();
        ctx.fill();

        // Front-left face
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

        // Front-right face
        ctx.fillStyle = "rgba(22, 119, 255, 0.25)";
        ctx.beginPath();
        ctx.moveTo(t11.px, t11.py);
        ctx.lineTo(t10.px, t10.py);
        ctx.lineTo(p10.px, p10.py);
        ctx.lineTo(p11.px, p11.py);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "rgba(0, 245, 200, 0.55)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      }

      // Floating civic event markers
      events.slice(0, 20).forEach((ev, idx) => {
        const nx = Math.max(-110, Math.min(110, (ev.longitude - 77.5946) * 2000));
        const nz = Math.max(-110, Math.min(110, (ev.latitude - 12.9716) * 2000));
        const pos = project(nx, 55 + (idx % 3) * 12, nz);
        const color = ev.priority >= 70 ? "#FF465A" : ev.priority >= 45 ? "#FFB020" : "#00F5C8";

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(pos.px, pos.py, 5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
      });

      if (!reducedMotion) {
        angle += 0.0035;
        pulse += 0.04;
        animId = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [events, reducedMotion]);

  return (
    <div style={{ position: "relative", width: "100%", height: 320 }}>
      <canvas
        ref={canvasRef}
        width={760}
        height={320}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 8,
          left: 14,
          fontSize: "0.75rem",
          color: "var(--text-muted)",
        }}
      >
        3D Holographic Bengaluru Simulation • {events.length} Live Markers
      </div>
    </div>
  );
}
