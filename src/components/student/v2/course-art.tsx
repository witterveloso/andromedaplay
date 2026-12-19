import { memo } from "react";

// Generated artwork for a course without a cover: a small constellation and an orbit
// in the course colour. Deterministic per course, so each course always looks the same
// and no two look alike.

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let x = seed || 1;
  return () => {
    x = (x * 16807) % 2147483647;
    return x / 2147483647;
  };
}

type Props = {
  seed: string;
  color: string;
  shape?: "wide" | "poster" | "square";
  className?: string;
};

export const CourseArt = memo(function CourseArt({
  seed,
  color,
  shape = "wide",
  className = "",
}: Props) {
  const r = rng(hash(seed));
  const [w, h] = shape === "poster" ? [200, 300] : shape === "square" ? [100, 100] : [320, 180];
  const id = `ca${hash(seed + shape).toString(36)}`;
  const gx = 0.25 + r() * 0.5;
  const gy = 0.25 + r() * 0.4;
  const stars = Array.from({ length: shape === "square" ? 18 : 70 }, () => ({
    x: r() * w,
    y: r() * h,
    s: r() < 0.9 ? 0.5 + r() * 0.7 : 1.3 + r() * 0.9,
    o: 0.25 + r() * 0.7,
  }));
  // A constellation: 5 linked bright stars around the glow.
  const cons = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2 + r() * 0.9;
    const d = (0.16 + r() * 0.22) * Math.min(w, h);
    return { x: gx * w + Math.cos(a) * d * 1.3, y: gy * h + Math.sin(a) * d };
  });
  const tilt = -25 + r() * 50;
  const orx = w * (0.38 + r() * 0.2);
  const ory = orx * (0.18 + r() * 0.12);
  const pa = r() * Math.PI * 2;
  const px = gx * w + Math.cos(pa) * orx;
  const py = gy * h + Math.sin(pa) * ory;

  return (
    <svg
      className={className}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ display: "block", width: "100%", height: "100%" }}
    >
      <defs>
        <radialGradient id={`${id}g`} cx={gx} cy={gy} r="0.9">
          <stop offset="0" stopColor={color} stopOpacity="0.95" />
          <stop offset="0.45" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor="#05050B" stopOpacity="1" />
        </radialGradient>
        <radialGradient id={`${id}c`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={w} height={h} fill="#05050B" />
      <rect width={w} height={h} fill={`url(#${id}g)`} />
      {stars.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.s} height={s.s} fill="#E6EAFF" opacity={s.o} />
      ))}
      <g transform={`rotate(${tilt} ${gx * w} ${gy * h})`}>
        <ellipse
          cx={gx * w}
          cy={gy * h}
          rx={orx}
          ry={ory}
          fill="none"
          stroke="rgba(255,255,255,.32)"
          strokeWidth="0.8"
        />
        <ellipse
          cx={gx * w}
          cy={gy * h}
          rx={orx * 0.62}
          ry={ory * 0.62}
          fill="none"
          stroke="rgba(255,255,255,.16)"
          strokeWidth="0.6"
          strokeDasharray="2 4"
        />
        <circle cx={px} cy={py} r={Math.min(w, h) * 0.07} fill={`url(#${id}c)`} />
        <circle cx={px} cy={py} r={Math.min(w, h) * 0.018} fill="#fff" />
      </g>
      <polyline
        points={cons.map((c) => `${c.x},${c.y}`).join(" ")}
        fill="none"
        stroke="rgba(220,228,255,.28)"
        strokeWidth="0.6"
      />
      {cons.map((c, i) => (
        <circle key={i} cx={c.x} cy={c.y} r={i === 0 ? 1.8 : 1.2} fill="#fff" opacity={0.9} />
      ))}
    </svg>
  );
});
