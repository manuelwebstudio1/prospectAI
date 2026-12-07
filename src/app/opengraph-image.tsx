import { ImageResponse } from "next/og";

export const alt = "ProspectAI – Find businesses. Build websites. Win clients.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const petals = Array.from({ length: 8 }, (_, i) => i * 45);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f6f1eb",
          padding: 72,
          color: "#1c1917",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
            }}
          >
            {petals.map((deg) => (
              <div
                key={deg}
                style={{
                  position: "absolute",
                  width: 12,
                  height: 24,
                  borderRadius: 999,
                  background: "#e85a2a",
                  transform: `rotate(${deg}deg) translateY(-10px)`,
                }}
              />
            ))}
          </div>
          <div style={{ fontSize: 32, fontWeight: 600 }}>ProspectAI</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 64, lineHeight: 1.05, fontWeight: 700, maxWidth: 920 }}>
            Find businesses. Build websites. Win clients.
          </div>
          <div style={{ fontSize: 28, color: "#6f6a64", maxWidth: 820 }}>
            AI business discovery and website generation for developers and agencies.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
