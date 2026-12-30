"use client";

/**
 * Three single-series charts, drawn as inline SVG — no chart library, because
 * one series per chart needs no plotting engine and a dependency would cost
 * more than it saves here.
 *
 * Design rules applied throughout:
 * - One series per chart, so one colour. Nominal categories all take the SAME
 *   colour: shading bars by their own value would double-encode length as hue
 *   and burn the only free channel on information the bar already shows.
 * - Hairline, solid grid one shade off the surface. Never dashed — dashing
 *   reads as "projection" when it is only a grid.
 * - Thin marks: 2px lines, 8px markers, 4px rounded bar ends, a 2px surface gap
 *   between adjacent bars rather than a border drawn around them.
 * - Labels are selective: the endpoint and the extreme, not a number on every
 *   point. The rest is reachable from the axis and the table view.
 */

const SERIES = "#047857"; // emerald-700 — 4.9:1 on white
const SERIES_SOFT = "rgba(4, 120, 87, 0.12)";
const GRID = "#e4e4e7";
const AXIS = "#d4d4d8";
const MUTED = "#71717a";

// --------------------------------------------------------------------- line --

export interface LinePoint {
  label: string;
  value: number;
  caption: string;
}

/** Score trend. Domain always includes 0 and 100 so runs stay comparable. */
export function LineChart({ points }: { points: LinePoint[] }) {
  const W = 320;
  const H = 170;
  const PAD_L = 30;
  const PAD_R = 12;
  const PAD_T = 12;
  const PAD_B = 30;

  const values = points.map((p) => p.value);
  const min = Math.min(0, ...values);
  const max = Math.max(100, ...values);
  const span = max - min || 1;

  const x = (i: number) =>
    points.length === 1
      ? PAD_L + (W - PAD_L - PAD_R) / 2
      : PAD_L + (i / (points.length - 1)) * (W - PAD_L - PAD_R);
  const y = (v: number) => PAD_T + (1 - (v - min) / span) * (H - PAD_T - PAD_B);

  const ticks = [0, 50, 100].filter((t) => t >= min && t <= max);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(p.value)}`).join(" ");
  const last = points.length - 1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Mock test score trend">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD_L} y1={y(t)} x2={W - PAD_R} y2={y(t)} stroke={GRID} strokeWidth="1" />
          <text x={PAD_L - 6} y={y(t) + 3} textAnchor="end" fontSize="9" fill={MUTED}>
            {t}%
          </text>
        </g>
      ))}

      {min < 0 && (
        <line x1={PAD_L} y1={y(0)} x2={W - PAD_R} y2={y(0)} stroke={AXIS} strokeWidth="1" />
      )}

      {points.length > 1 && (
        <path d={path} fill="none" stroke={SERIES} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      )}

      {points.map((p, i) => (
        <g key={i}>
          {/* Generous invisible hit area — the visible dot is 8px, the target is not. */}
          <circle cx={x(i)} cy={y(p.value)} r="12" fill="transparent">
            <title>{p.caption}</title>
          </circle>
          <circle cx={x(i)} cy={y(p.value)} r="4" fill={SERIES} stroke="#ffffff" strokeWidth="2" />
        </g>
      ))}

      {/* Direct-label the endpoint only. */}
      {points.length > 0 && (
        <text
          x={Math.min(x(last), W - PAD_R - 4)}
          y={Math.max(y(points[last].value) - 10, PAD_T + 8)}
          textAnchor={points.length === 1 ? "middle" : "end"}
          fontSize="10"
          fontWeight="700"
          fill={SERIES}
        >
          {points[last].value}%
        </text>
      )}

      {points.map((p, i) =>
        // Thin the x labels so they never collide on a narrow screen.
        i === 0 || i === last || points.length <= 4 ? (
          <text
            key={`l${i}`}
            x={x(i)}
            y={H - 10}
            textAnchor={i === 0 && points.length > 1 ? "start" : i === last && points.length > 1 ? "end" : "middle"}
            fontSize="9"
            fill={MUTED}
          >
            {p.label}
          </text>
        ) : null,
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------- bar --

export interface BarDatum {
  label: string;
  value: number;
  caption: string;
}

/**
 * Horizontal bars — subject names are long and horizontal keeps them readable
 * on a phone without rotating the text.
 */
export function BarChart({ data, max = 100 }: { data: BarDatum[]; max?: number }) {
  const ROW = 30;
  const GAP = 2; // surface gap between adjacent bars, not a border
  const W = 320;
  const LABEL_W = 96;
  const VALUE_W = 34;
  const H = data.length * (ROW + GAP);
  const trackW = W - LABEL_W - VALUE_W;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Accuracy by subject">
      {data.map((d, i) => {
        const yTop = i * (ROW + GAP);
        const w = Math.max(0, Math.min(1, d.value / max)) * trackW;
        return (
          <g key={d.label}>
            <title>{d.caption}</title>
            <text x={0} y={yTop + ROW / 2 + 3} fontSize="10" fill={MUTED}>
              {d.label.length > 16 ? `${d.label.slice(0, 15)}…` : d.label}
            </text>
            <rect x={LABEL_W} y={yTop + 7} width={trackW} height={ROW - 14} rx="4" fill={GRID} />
            {w > 0 && (
              <rect x={LABEL_W} y={yTop + 7} width={w} height={ROW - 14} rx="4" fill={SERIES} />
            )}
            <text
              x={W}
              y={yTop + ROW / 2 + 3}
              textAnchor="end"
              fontSize="10"
              fontWeight="600"
              fill={MUTED}
              className="tabular-nums"
            >
              {d.value}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// -------------------------------------------------------------------- radar --

export interface RadarAxis {
  label: string;
  value: number;
  caption: string;
}

/**
 * OLQ evidence radar. The value plotted is how much rehearsal evidence each
 * quality has (none → strong), not a rating of the candidate — the axis legend
 * and the surrounding copy both say so.
 */
export function RadarChart({ axes, max }: { axes: RadarAxis[]; max: number }) {
  const SIZE = 320;
  const C = SIZE / 2;
  const R = 96;

  if (axes.length < 3) return null;

  const angle = (i: number) => (i / axes.length) * Math.PI * 2 - Math.PI / 2;
  const point = (i: number, r: number) => ({
    x: C + Math.cos(angle(i)) * r,
    y: C + Math.sin(angle(i)) * r,
  });

  const rings = Array.from({ length: max }, (_, i) => ((i + 1) / max) * R);
  const polygon = axes
    .map((a, i) => {
      const p = point(i, (Math.max(0, a.value) / max) * R);
      return `${p.x},${p.y}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full" role="img" aria-label="Officer Like Quality evidence">
      {rings.map((r, i) => (
        <polygon
          key={i}
          points={axes.map((_, j) => {
            const p = point(j, r);
            return `${p.x},${p.y}`;
          }).join(" ")}
          fill="none"
          stroke={GRID}
          strokeWidth="1"
        />
      ))}

      {axes.map((_, i) => {
        const p = point(i, R);
        return <line key={i} x1={C} y1={C} x2={p.x} y2={p.y} stroke={GRID} strokeWidth="1" />;
      })}

      <polygon points={polygon} fill={SERIES_SOFT} stroke={SERIES} strokeWidth="2" strokeLinejoin="round" />

      {axes.map((a, i) => {
        const p = point(i, (Math.max(0, a.value) / max) * R);
        return (
          <g key={`m${i}`}>
            <circle cx={p.x} cy={p.y} r="10" fill="transparent">
              <title>{a.caption}</title>
            </circle>
            <circle cx={p.x} cy={p.y} r="3" fill={SERIES} stroke="#ffffff" strokeWidth="1.5" />
          </g>
        );
      })}

      {axes.map((a, i) => {
        const p = point(i, R + 18);
        const cos = Math.cos(angle(i));
        return (
          <text
            key={`t${i}`}
            x={p.x}
            y={p.y + 3}
            textAnchor={cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle"}
            fontSize="8"
            fill={MUTED}
          >
            {a.label.length > 14 ? `${a.label.slice(0, 13)}…` : a.label}
          </text>
        );
      })}
    </svg>
  );
}
