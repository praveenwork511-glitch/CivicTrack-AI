export default function Icon3D({
  symbol,
  color = "#00d9ff",
  size = 44,
}: {
  symbol: string;
  color?: string;
  size?: number;
}) {
  return (
    <div
      className="icon-3d"
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        background: `linear-gradient(145deg, ${color}33, rgba(5, 11, 24, 0.9))`,
        border: `1px solid ${color}88`,
        boxShadow: `0 8px 18px rgba(0, 0, 0, 0.6), 0 0 16px ${color}44`,
        display: "grid",
        placeItems: "center",
        fontSize: size * 0.48,
        flexShrink: 0,
      }}
    >
      {symbol}
    </div>
  );
}
