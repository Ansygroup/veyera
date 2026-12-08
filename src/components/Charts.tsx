import { compact } from "../lib/format";

export function Sparkline({
  values,
  labels,
  height = 130,
  accent = "#d4f03a",
}: {
  values: number[];
  labels?: string[];
  height?: number;
  accent?: string;
}) {
  const w = 640;
  const pad = { l: 44, r: 12, t: 12, b: 22 };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) =>
    pad.l + (i / Math.max(1, values.length - 1)) * (w - pad.l - pad.r);
  const y = (v: number) =>
    pad.t + (1 - (v - min) / span) * (height - pad.t - pad.b);
  const line = values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(values.length - 1)} ${height - pad.b} L${x(0)} ${height - pad.b} Z`;
  const gid = `spark-${Math.round(max)}-${values.length}`;

  return (
    <svg className="chart" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.22" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line
            x1={pad.l}
            x2={w - pad.r}
            y1={pad.t + t * (height - pad.t - pad.b)}
            y2={pad.t + t * (height - pad.t - pad.b)}
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeDasharray="3 5"
          />
          <text
            x={4}
            y={pad.t + t * (height - pad.t - pad.b) + 4}
            fontSize="11"
            fill="currentColor"
            opacity="0.55"
            fontFamily="IBM Plex Mono, monospace"
          >
            {compact(max - t * span)}
          </text>
        </g>
      ))}
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="3.6" fill={accent} />
      {labels?.map((l, i) => (
        <text
          key={l + i}
          x={x((i / (labels.length - 1)) * (values.length - 1))}
          y={height - 6}
          fontSize="10.5"
          fill="currentColor"
          opacity="0.5"
          textAnchor={i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle"}
        >
          {l}
        </text>
      ))}
    </svg>
  );
}

export function Bars({
  items,
  format,
  active,
}: {
  items: { label: string; value: number; note?: string }[];
  format: (n: number) => string;
  active?: string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="bar-list">
      {items.map((i) => (
        <div className={`bar-row ${active === i.label ? "active" : ""}`} key={i.label}>
          <span className="bar-label">{i.label}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(i.value / max) * 100}%` }} />
          </span>
          <span className="bar-value">{format(i.value)}</span>
        </div>
      ))}
    </div>
  );
}

export function Ring({ percent, label }: { percent: number; label: string }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring">
      <svg viewBox="0 0 84 84" width="84" height="84">
        <circle cx="42" cy="42" r={r} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="8" />
        <circle
          cx="42"
          cy="42"
          r={r}
          fill="none"
          stroke="#d4f03a"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${(percent / 100) * c} ${c}`}
          transform="rotate(-90 42 42)"
        />
      </svg>
      <span>{label}</span>
    </div>
  );
}
