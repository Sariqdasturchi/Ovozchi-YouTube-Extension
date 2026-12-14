import { ImageResponse } from "next/og";

export const alt =
  "Ovozchi — YouTube videolarini real vaqtda o'zbek tilida tinglang";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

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
          padding: "64px 72px",
          backgroundColor: "#09090B",
          backgroundImage:
            "radial-gradient(circle at 50% 0%, rgba(48, 155, 66, 0.28) 0%, rgba(9, 9, 11, 0) 65%)",
          color: "#FAFAFA",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <div
            style={{
              width: "68px",
              height: "68px",
              borderRadius: "18px",
              backgroundColor: "#309B42",
              border: "2px solid #43B856",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "7px",
            }}
          >
            <div
              style={{
                width: "9px",
                height: "36px",
                borderRadius: "999px",
                backgroundColor: "#FFFFFF",
              }}
            />
            <div
              style={{
                width: "9px",
                height: "24px",
                borderRadius: "999px",
                backgroundColor: "#FFFFFF",
              }}
            />
            <div
              style={{
                width: "9px",
                height: "13px",
                borderRadius: "999px",
                backgroundColor: "#FFFFFF",
              }}
            />
          </div>
          <span
            style={{
              fontSize: "34px",
              fontWeight: 700,
              letterSpacing: "-0.02em",
            }}
          >
            Ovozchi
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            Xorijiy YouTube videolarini o&apos;zbek tilida tinglang
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#A1A1AA",
              lineHeight: 1.4,
              maxWidth: "860px",
            }}
          >
            Dasturlash darslari, kurslar va ma&apos;ruzalar uchun real vaqtda
            sinxron AI dublyaj kengaytmasi.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.1)",
            paddingTop: "24px",
          }}
        >
          <span style={{ fontSize: "22px", color: "#43B856", fontWeight: 600 }}>
            ovozchi.uz
          </span>
          <span style={{ fontSize: "20px", color: "#A1A1AA" }}>
            Chrome • Edge • Brave • Arc
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
