import { useEffect, useRef } from "react";

export default function Background3D({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let t = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const stars = Array.from({ length: 70 }, (_, i) => ({
      x: ((i * 137) % 1000) / 1000,
      y: ((i * 251) % 1000) / 1000,
      z: (i % 5) + 1,
    }));

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // 3D perspective floor grid
      const horizon = h * 0.42;
      ctx.strokeStyle = "rgba(0, 217, 255, 0.10)";
      ctx.lineWidth = 1;

      for (let i = -10; i <= 10; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 28, horizon);
        ctx.lineTo(w / 2 + i * 160, h);
        ctx.stroke();
      }

      const offset = (t * 24) % 40;
      for (let y = 0; y < 12; y++) {
        const py = horizon + Math.pow((y * 40 + offset) / 480, 1.8) * (h - horizon);
        if (py <= h) {
          ctx.beginPath();
          ctx.moveTo(0, py);
          ctx.lineTo(w, py);
          ctx.stroke();
        }
      }

      // Floating 3D depth particles
      for (const s of stars) {
        const px = ((s.x * w + t * s.z * 6) % w);
        const py = ((s.y * h + Math.sin(t + s.z) * 12) % h);
        ctx.fillStyle = `rgba(0, 245, 200, ${0.12 + s.z * 0.06})`;
        ctx.beginPath();
        ctx.arc(px, py, s.z * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        t += 0.015;
        animId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
        opacity: 0.85,
      }}
    />
  );
}
