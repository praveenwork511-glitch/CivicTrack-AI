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
    let angle = 0.6;

    const buildings = Array.from({ length: 28 }, (_, i) => ({
      x: ((i % 7) - 3) * 38,
      z: (Math.floor(i / 7) - 1.5) * 42,
      h: 22 + ((i * 19) % 58),
      w: 18 + (i % 3) * 4,
    }));

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.58;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      const project = (x: number, y: number, z: number) => {
        const rx = x * cos - z * sin;
        const rz = x * sin + z * cos;
        return {
          px: cx + rx,
          py: cy + rz * 0.45 - y,
        };
      };

      // Holographic grid & scanning ring
      ctx.strokeStyle = "rgba(0, 217, 255, 0.16)";
      ctx.lineWidth = 1;
      for (let g = -160; g <= 160; g += 40) {
        const a = project(g, 0, -160);
        const b = project(g, 0, 160);
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
        ctx.stroke();

        const c = project(-160, 0, g);
        const d = project(160, 0, g);
        ctx.beginPath();
        ctx.moveTo(c.px, c.py);
        ctx.lineTo(d.px, d.py);
        ctx.stroke();
      }

      // Glowing road corridors
      ctx.strokeStyle = "rgba(0, 245, 200, 0.55)";
      ctx.lineWidth = 2;
      const roadA = project(-150, 0, 0);
      const roadB = project(150, 0, 0);
      ctx.beginPath();
      ctx.moveTo(roadA.px, roadA.py);
      ctx.lineTo(roadB.px, roadB.py);
      ctx.stroke();

      // Holographic buildings
      for (const b of buildings) {
        const base = project(b.x, 0, b.z);
        const top = project(b.x, b.h, b.z);
        ctx.fillStyle = "rgba(22, 119, 255, 0.18)";
        ctx.strokeStyle = "rgba(0, 217, 255, 0.55)";
        ctx.lineWidth = 1;
        ctx.fillRect(top.px - b.w / 2, top.py, b.w, base.py - top.py);
        ctx.strokeRect(top.px - b.w / 2, top.py, b.w, base.py - top.py);
      }

      // Floating civic event markers (mapped around Bengaluru center 12.9716, 77.5946)
      events.slice(0, 20).forEach((ev, idx) => {
        const nx = Math.max(-120, Math.min(120, (ev.longitude - 77.5946) * 2000));
        const nz = Math.max(-120, Math.min(120, (ev.latitude - 12.9716) * 2000));
        const pos = project(nx, 45 + (idx % 3) * 10, nz);
        const color = ev.priority >= 70 ? "#FF465A" : ev.priority >= 45 ? "#FFB020" : "#00F5C8";

        ctx.beginPath();
        ctx.arc(pos.px, pos.py, 5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pos.px, pos.py, 10, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.stroke();
      });

      if (!reducedMotion) {
        angle += 0.004;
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
          bottom: 10,
          left: 14,
          fontSize: "0.75rem",
          color: "var(--text-muted)",
        }}
      >
        Stylized 3D Bengaluru Holographic Simulation • {events.length} Live Markers
      </div>
    </div>
  );
}
