"use client";

import { motion } from "framer-motion";

interface OvozchiLogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

export function OvozchiLogo({
  size = 32,
  animated = true,
  className = "",
}: OvozchiLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="Ovozchi"
    >
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="16"
        fill="#309B42"
        stroke="rgba(90,210,110,0.45)"
        strokeWidth="1.5"
      />
      {[
        { x: 17, y: 15, h: 34, delay: 0 },
        { x: 28, y: 21, h: 22, delay: 0.16 },
        { x: 39, y: 26, h: 12, delay: 0.32 },
      ].map((bar, i) => (
        <motion.rect
          key={i}
          x={bar.x}
          y={bar.y}
          width={7.5}
          height={bar.h}
          rx={3.75}
          fill="#FAFAFA"
          style={{ transformOrigin: `${bar.x + 3.75}px 32px` }}
          animate={
            animated
              ? { scaleY: [0.85, 1.15, 0.85], opacity: [0.88, 1, 0.88] }
              : undefined
          }
          transition={
            animated
              ? {
                  duration: 1.4,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: bar.delay,
                }
              : undefined
          }
        />
      ))}
    </svg>
  );
}
