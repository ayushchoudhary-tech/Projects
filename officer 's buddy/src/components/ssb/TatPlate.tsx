"use client";

/**
 * Abstract stand-in pictures for the PPDT and TAT stages.
 *
 * These are NOT the real test plates. The Services do not publish theirs, and
 * reproducing them would be both unsourceable and a copyright problem. What
 * matters for rehearsal is the property the real plates have: enough suggestion
 * to start a story, too little to fix its meaning. So these are deliberately
 * low-contrast, faceless silhouettes — the UI labels them as placeholders.
 */

const HAZE = "url(#tat-haze)";

function Defs() {
  return (
    <defs>
      <filter id="tat-haze" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="1.6" />
      </filter>
      <linearGradient id="tat-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#d9d9d6" />
        <stop offset="100%" stopColor="#b4b4b0" />
      </linearGradient>
    </defs>
  );
}

/** A faceless standing figure. */
function Figure({ x, y, scale = 1, tone = "#5a5a57" }: { x: number; y: number; scale?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={tone} filter={HAZE}>
      <circle cx="0" cy="-26" r="7" />
      <path d="M -7 -18 Q 0 -22 7 -18 L 9 6 L -9 6 Z" />
      <rect x="-7" y="6" width="5.5" height="20" rx="2" />
      <rect x="1.5" y="6" width="5.5" height="20" rx="2" />
    </g>
  );
}

function SeatedFigure({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill="#5a5a57" filter={HAZE}>
      <circle cx="0" cy="-16" r="6.5" />
      <path d="M -6 -9 Q 0 -13 6 -9 L 8 8 L -8 8 Z" />
      <rect x="-8" y="8" width="18" height="5" rx="2" />
    </g>
  );
}

function Ground({ y = 150 }: { y?: number }) {
  return <rect x="0" y={y} width="320" height={200 - y} fill="#8f8f8b" filter={HAZE} />;
}

function Scene({ scene }: { scene: string }) {
  switch (scene) {
    case "figure-path":
      return (
        <>
          <Ground y={150} />
          <path d="M 140 200 L 158 150 L 168 150 L 200 200 Z" fill="#a3a39f" filter={HAZE} />
          <Figure x={160} y={148} scale={1.1} />
        </>
      );
    case "group-table":
      return (
        <>
          <Ground y={155} />
          <rect x="110" y="132" width="100" height="8" rx="3" fill="#777773" filter={HAZE} />
          <Figure x={100} y={132} scale={0.85} />
          <Figure x={140} y={128} scale={0.8} />
          <Figure x={185} y={128} scale={0.8} />
          <Figure x={222} y={132} scale={0.85} />
        </>
      );
    case "figure-window":
      return (
        <>
          <Ground y={165} />
          <rect x="170" y="30" width="90" height="110" fill="#cfcfca" filter={HAZE} />
          <rect x="213" y="30" width="4" height="110" fill="#8f8f8b" filter={HAZE} />
          <Figure x={140} y={163} scale={1.15} />
        </>
      );
    case "two-figures":
      return (
        <>
          <Ground y={158} />
          <Figure x={105} y={156} scale={1.05} />
          <Figure x={215} y={156} scale={1.05} />
        </>
      );
    case "figure-water":
      return (
        <>
          <rect x="0" y="120" width="320" height="80" fill="#9a9a97" filter={HAZE} />
          <rect x="0" y="112" width="320" height="10" fill="#adada9" filter={HAZE} />
          <Figure x={90} y={118} scale={1.05} />
        </>
      );
    case "crowd-structure":
      return (
        <>
          <Ground y={160} />
          <path d="M 120 160 L 120 60 L 200 40 L 200 160 Z" fill="#a8a8a4" filter={HAZE} />
          {[70, 96, 122, 150, 178, 206, 236].map((x, i) => (
            <Figure key={x} x={x} y={158} scale={0.72 + (i % 3) * 0.06} />
          ))}
        </>
      );
    case "figure-stairs":
      return (
        <>
          <Ground y={170} />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={i}
              x={80 + i * 32}
              y={170 - i * 22}
              width="32"
              height={22 + i * 22}
              fill="#a0a09c"
              filter={HAZE}
            />
          ))}
          <Figure x={160} y={126} scale={0.95} />
        </>
      );
    case "figure-seated":
      return (
        <>
          <Ground y={162} />
          <SeatedFigure x={160} y={150} scale={1.3} />
        </>
      );
    case "group-vehicle":
      return (
        <>
          <Ground y={158} />
          <rect x="60" y="112" width="120" height="34" rx="8" fill="#93938f" filter={HAZE} />
          <circle cx="88" cy="150" r="10" fill="#6e6e6b" filter={HAZE} />
          <circle cx="154" cy="150" r="10" fill="#6e6e6b" filter={HAZE} />
          <Figure x={215} y={156} scale={0.95} />
          <Figure x={248} y={156} scale={0.9} />
        </>
      );
    case "figure-height":
      return (
        <>
          <rect x="0" y="150" width="320" height="50" fill="#9c9c98" filter={HAZE} />
          <path d="M 30 150 L 110 96 L 190 150 Z" fill="#adada9" filter={HAZE} />
          <path d="M 150 150 L 230 82 L 310 150 Z" fill="#a0a09c" filter={HAZE} />
          <Figure x={110} y={96} scale={0.8} />
        </>
      );
    case "two-figures-bed":
      return (
        <>
          <Ground y={168} />
          <rect x="150" y="132" width="130" height="12" rx="4" fill="#a8a8a4" filter={HAZE} />
          <ellipse cx="215" cy="126" rx="52" ry="9" fill="#7d7d79" filter={HAZE} />
          <Figure x={110} y={166} scale={1.05} />
        </>
      );
    case "blank":
    default:
      return null;
  }
}

export default function TatPlate({
  scene,
  alt,
  blank = false,
}: {
  scene: string;
  alt: string;
  blank?: boolean;
}) {
  if (blank) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="flex aspect-[8/5] w-full items-center justify-center rounded-lg border border-zinc-300 bg-white"
      >
        <p className="px-6 text-center text-xs leading-relaxed text-zinc-400">
          Blank slide — picture a scene of your own and write a story about it.
        </p>
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label={alt}
      className="aspect-[8/5] w-full rounded-lg border border-zinc-300 bg-zinc-200"
    >
      <Defs />
      <rect x="0" y="0" width="320" height="200" fill="url(#tat-sky)" />
      <Scene scene={scene} />
    </svg>
  );
}
