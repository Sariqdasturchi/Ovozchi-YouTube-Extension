const BARS = [
  { x: 17, y: 15, h: 34 },
  { x: 28, y: 21, h: 22 },
  { x: 39, y: 26, h: 12 },
];

/** Ovozchi belgisi. Yonida "Ovozchi" yozuvi turadi, shuning uchun bezak sifatida. */
export function OvozchiLogo({
  size = 32,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="17" fill="#C6F432" />
      {BARS.map((bar) => (
        <rect
          key={bar.x}
          x={bar.x}
          y={bar.y}
          width={7.5}
          height={bar.h}
          rx={3.75}
          fill="#0B0B0C"
        />
      ))}
    </svg>
  );
}
