export default function City3D({ reducedMotion }: { reducedMotion: boolean }) {
  const towers = [
    { x: -70, z: -30, h: 65, c: "#00d9ff" },
    { x: -30, z: -50, h: 95, c: "#1677ff" },
    { x: 10, z: -20, h: 120, c: "#00f5c8" },
    { x: 55, z: -40, h: 80, c: "#00d9ff" },
    { x: -50, z: 25, h: 75, c: "#1677ff" },
    { x: 0, z: 35, h: 105, c: "#00d9ff" },
    { x: 45, z: 20, h: 70, c: "#00f5c8" },
  ];

  return (
    <div
      style={{
        height: 240,
        display: "grid",
        placeItems: "center",
        perspective: 900,
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div
        style={{
          width: 240,
          height: 240,
          position: "relative",
          transformStyle: "preserve-3d",
          transform: "rotateX(62deg) rotateZ(45deg)",
          animation: reducedMotion ? "none" : "spin3d 22s linear infinite",
        }}
      >
        {/* Glowing circular holographic base */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(0,217,255,0.28), rgba(22,119,255,0.06) 70%, transparent)",
            border: "2px solid rgba(0,217,255,0.45)",
            boxShadow: "0 0 40px rgba(0,217,255,0.35)",
          }}
        />
        {towers.map((t, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 110 + t.x,
              top: 110 + t.z,
              width: 22,
              height: 22,
              transformStyle: "preserve-3d",
              transform: `translateZ(${t.h / 2}px)`,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: `${t.c}55`,
                border: `1px solid ${t.c}`,
                boxShadow: `0 0 16px ${t.c}88`,
                transform: `translateZ(${t.h / 2}px)`,
              }}
            />
            <div
              style={{
                position: "absolute",
                width: 22,
                height: t.h,
                background: `linear-gradient(to top, rgba(22,119,255,0.12), ${t.c}66)`,
                border: `1px solid ${t.c}66`,
                transform: `rotateX(-90deg) translateZ(11px)`,
                transformOrigin: "center top",
              }}
            />
          </div>
        ))}
      </div>
      <style>{`@keyframes spin3d { from { transform: rotateX(62deg) rotateZ(0deg); } to { transform: rotateX(62deg) rotateZ(360deg); } }`}</style>
    </div>
  );
}
