import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Ovozchi: xorijiy YouTube videolarini özbekça tinglang";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (file: string) =>
  readFile(join(process.cwd(), "src/app/_og", file));

const [latin, latinExt] = await Promise.all([
  font("geologica-latin-600-normal.woff"),
  font("geologica-latin-ext-600-normal.woff"),
]);

const LOGO_BARS = [54, 35, 19];
const WAVE = [
  30, 62, 44, 88, 70, 100, 58, 84, 40, 66, 92, 52, 76, 34, 60, 96, 72, 46, 82,
  56, 90, 38, 68, 50, 78, 32, 64, 86, 48, 74, 42, 58,
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 68px 0",
          backgroundColor: "#F4F7F1",
          color: "#0C1F13",
          fontFamily: "Geologica, GeologicaExt",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 20,
              backgroundColor: "#309B42",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            {LOGO_BARS.map((height) => (
              <div
                key={height}
                style={{
                  width: 10,
                  height: height * 0.75,
                  borderRadius: 5,
                  backgroundColor: "#FFFFFF",
                }}
              />
            ))}
          </div>
          <span style={{ fontSize: 40 }}>Ovozchi</span>
        </div>

        <div
          style={{
            fontSize: 98,
            lineHeight: 1,
            letterSpacing: "-0.05em",
            maxWidth: 980,
          }}
        >
          Xorijiy videolarni özbekça tinglang
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            margin: "0 -68px",
            padding: "0 68px",
            height: 170,
            backgroundColor: "#0C2415",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            {WAVE.map((height, i) => (
              <div
                key={i}
                style={{
                  width: 11,
                  height: height,
                  borderRadius: 5,
                  backgroundColor: i < 20 ? "#6FE38B" : "#35774A",
                }}
              />
            ))}
          </div>
          <span style={{ fontSize: 34, color: "#FFFFFF" }}>ovozchi.uz</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geologica", data: latin, weight: 600 },
        { name: "GeologicaExt", data: latinExt, weight: 600 },
      ],
    }
  );
}
