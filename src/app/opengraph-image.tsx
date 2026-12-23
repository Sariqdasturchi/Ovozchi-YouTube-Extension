import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Ovozchi: xorijiy YouTube videolarini özbekça tinglang";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const asset = (file: string) =>
  readFile(join(process.cwd(), "src/app/_og", file));

const [latin, latinExt, globe] = await Promise.all([
  asset("nunito-latin-900-normal.woff"),
  asset("nunito-latin-ext-900-normal.woff"),
  asset("globe.jpg"),
]);
const GLOBE_SRC = `data:image/jpeg;base64,${globe.toString("base64")}`;

const LOGO_BARS = [40, 26, 14];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "52px 64px",
          backgroundColor: "#0B0B0C",
          color: "#FFFFFF",
          fontFamily: "Nunito, NunitoExt",
        }}
      >
        <img
          src={GLOBE_SRC}
          alt=""
          width={1200}
          height={630}
          style={{ position: "absolute", left: 0, top: 196 }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 20,
              backgroundColor: "#C6F432",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
            }}
          >
            {LOGO_BARS.map((height) => (
              <div
                key={height}
                style={{
                  width: 9,
                  height,
                  borderRadius: 5,
                  backgroundColor: "#0B0B0C",
                }}
              />
            ))}
          </div>
          <span style={{ fontSize: 50, letterSpacing: "-0.03em" }}>
            Ovozchi
          </span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 38,
            fontSize: 100,
            lineHeight: 1,
            letterSpacing: "-0.035em",
          }}
        >
          <span>Xorijiy videolarni</span>
          <div style={{ display: "flex", gap: 26 }}>
            <span style={{ color: "#C6F432" }}>özbekça</span>
            <span>tinglang</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Nunito", data: latin, weight: 900 },
        { name: "NunitoExt", data: latinExt, weight: 900 },
      ],
    }
  );
}
