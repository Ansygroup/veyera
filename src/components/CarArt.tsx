import type { Body } from "../types";

interface Props {
  body: Body;
  paint: string;
  ink: string;
  className?: string;
  id: string;
  slug?: string;
  alt?: string;
}

const PHOTOS = new Set([
  "vantis-gt-r",
  "lumen-e7",
  "sarek-terra-x5",
  "corva-v3",
  "vantis-rs",
  "kestrel-r",
  "kestrel-trail",
  "nuvo-uno",
  "harlow-estate-40",
  "nuvo-duo",
  "rosso-spider",
  "marcel-gt-tourer",
]);

interface Shape {
  x1: number;
  x2: number;
  roofY: number;
  beltY: number;
  open?: boolean;
  bed?: boolean;
  boxy?: boolean;
}

const SHAPES: Record<Body, Shape> = {
  Coupe: { x1: 168, x2: 338, roofY: 62, beltY: 108 },
  Sedan: { x1: 146, x2: 352, roofY: 56, beltY: 108 },
  SUV: { x1: 146, x2: 356, roofY: 48, beltY: 102, boxy: true },
  Hatchback: { x1: 148, x2: 342, roofY: 56, beltY: 106 },
  Convertible: { x1: 190, x2: 310, roofY: 110, beltY: 108, open: true },
  Estate: { x1: 144, x2: 372, roofY: 54, beltY: 106, boxy: true },
  Pickup: { x1: 148, x2: 288, roofY: 52, beltY: 104, bed: true },
};

export default function CarArt({ body, paint, ink, className, id, slug, alt }: Props) {
  if (slug && PHOTOS.has(slug)) {
    return (
      <picture>
        <source
          type="image/webp"
          srcSet={`/cars/${slug}-640.webp 640w, /cars/${slug}.webp 1392w`}
          sizes="(max-width: 720px) 90vw, 1392px"
        />
        <img
          className={`car-photo ${className ?? ""}`}
          src={`/cars/${slug}.jpg`}
          alt={alt ?? `${body} in ${paint}, side view`}
          loading="lazy"
          decoding="async"
        />
      </picture>
    );
  }

  const s = SHAPES[body];
  const groundY = 168;
  const wheelY = 150;
  const frontWheel = 126;
  const rearWheel = 348;
  const bodyBottom = 156;

  const cabin = s.open
    ? `M${s.x1} ${s.beltY} C${s.x1 + 12} ${s.roofY + 8} ${s.x1 + 34} ${s.roofY - 4} ${
        s.x1 + 62
      } ${s.roofY - 10} L${s.x1 + 74} ${s.beltY} Z`
    : `M${s.x1} ${s.beltY} C${s.x1 + 10} ${s.roofY + 22} ${s.x1 + 40} ${s.roofY} ${
        s.x1 + 70
      } ${s.roofY - 4} L${s.x2 - 74} ${s.roofY - 4} C${s.x2 - 34} ${s.roofY} ${
        s.x2 - 12
      } ${s.roofY + 20} ${s.x2} ${s.beltY} Z`;

  const bPillar = s.x1 + (s.x2 - s.x1) * 0.46;

  const glassRear = `M${bPillar + 8} ${s.roofY + 3} L${s.x2 - 66} ${s.roofY + 3} C${
    s.x2 - 30
  } ${s.roofY + 8} ${s.x2 - 12} ${s.roofY + 26} ${s.x2 - 2} ${s.beltY - 8} L${
    bPillar + 8
  } ${s.beltY - 8} Z`;

  const glassFront = s.open
    ? ""
    : `M${bPillar - 4} ${s.roofY + 3} L${s.x1 + 66} ${s.roofY + 3} C${
        s.x1 + 44
      } ${s.roofY + 10} ${s.x1 + 22} ${s.roofY + 26} ${s.x1 + 12} ${
        s.beltY - 8
      } L${bPillar - 4} ${s.beltY - 8} Z`;

  const bodyPath = s.boxy
    ? `M54 ${bodyBottom} L54 ${s.beltY + 4} C54 ${s.beltY - 8} 64 ${s.beltY - 14} 82 ${
        s.beltY - 16
      } L372 ${s.beltY - 16} C388 ${s.beltY - 14} 396 ${s.beltY - 6} 396 ${
        s.beltY + 6
      } L396 ${bodyBottom} Z`
    : `M54 ${bodyBottom} L54 ${s.beltY + 10} C54 ${s.beltY - 2} 64 ${s.beltY - 10} 84 ${
        s.beltY - 12
      } L366 ${s.beltY - 12} C388 ${s.beltY - 10} 398 ${s.beltY - 2} 398 ${
        s.beltY + 12
      } L398 ${bodyBottom} Z`;

  return (
    <svg
      className={className}
      viewBox="0 0 450 200"
      role="img"
      aria-label={`${body} in ${paint}, side view`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`paint-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={paint} />
          <stop offset="62%" stopColor={paint} />
          <stop offset="100%" stopColor={ink} />
        </linearGradient>
        <linearGradient id={`glass-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
          <stop offset="55%" stopColor="#1c2a31" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#0e1518" stopOpacity="0.82" />
        </linearGradient>
        <radialGradient id={`tyre-${id}`} cx="50%" cy="42%" r="60%">
          <stop offset="0%" stopColor="#3b3d40" />
          <stop offset="100%" stopColor="#101112" />
        </radialGradient>
        <radialGradient id={`shadow-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#12100e" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#12100e" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse
        cx="226"
        cy={groundY + 6}
        rx="176"
        ry="16"
        fill={`url(#shadow-${id})`}
      />

      {/* body */}
      <path d={bodyPath} fill={`url(#paint-${id})`} />
      {/* shoulder highlight */}
      <path
        d={`M70 ${s.beltY - 4} L382 ${s.beltY - 4}`}
        stroke="#ffffff"
        strokeOpacity="0.26"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />

      {/* pickup bed */}
      {s.bed && (
        <>
          <path
            d={`M292 ${s.beltY - 40} L292 ${s.beltY - 4} L392 ${s.beltY - 4} L392 ${
              s.beltY - 34
            } Z`}
            fill={ink}
            opacity="0.55"
          />
          <path
            d={`M298 ${s.beltY - 32} L386 ${s.beltY - 32}`}
            stroke="#ffffff"
            strokeOpacity="0.28"
            strokeWidth="2"
          />
        </>
      )}

      {/* cabin */}
      <path d={cabin} fill={`url(#paint-${id})`} />
      {s.open ? (
        <>
          <path
            d={`M${s.x1 + 8} ${s.beltY - 2} L${s.x2} ${s.beltY - 2} L${s.x2 - 12} ${
              s.beltY - 26
            } L${s.x1 + 66} ${s.beltY - 26} Z`}
            fill="#1d1a17"
            opacity="0.85"
          />
          <path
            d={`M${bPillar - 6} ${s.beltY - 4} L${bPillar - 6} ${s.beltY - 28}`}
            stroke="#2a2521"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path d={glassFront} fill={`url(#glass-${id})`} />
          <path d={glassRear} fill={`url(#glass-${id})`} />
          <path
            d={`M${bPillar} ${s.roofY + 1} L${bPillar} ${s.beltY - 6}`}
            stroke={ink}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d={`M${s.x1 + 4} ${s.beltY - 8} L${s.x2 - 2} ${s.beltY - 8}`}
            stroke={ink}
            strokeWidth="6"
            strokeLinecap="round"
          />
        </>
      )}

      {/* mirrors + lights */}
      <rect
        x={s.x1 - 6}
        y={s.beltY - 14}
        width="16"
        height="7"
        rx="3"
        fill={ink}
      />
      <path
        d={`M56 ${s.beltY + 6} q10 -6 18 0 q-4 8 -18 8 Z`}
        fill="#ffe9b0"
      />
      <path
        d={`M390 ${s.beltY + 6} q-8 -4 -14 0 q4 9 14 9 Z`}
        fill="#c8402c"
        opacity="0.9"
      />

      {/* wheels */}
      {[frontWheel, rearWheel].map((x) => (
        <g key={x}>
          <circle cx={x} cy={wheelY} r="30" fill="#0c0d0e" opacity="0.28" />
          <circle cx={x} cy={wheelY} r="27" fill={`url(#tyre-${id})`} />
          <circle
            cx={x}
            cy={wheelY}
            r="16"
            fill="#d9d8d3"
            stroke="#8f918f"
            strokeWidth="2"
          />
          <circle cx={x} cy={wheelY} r="6" fill="#5d6163" />
          <circle cx={x} cy={wheelY} r="2" fill="#ecebe6" />
        </g>
      ))}

      {/* arch shading */}
      {[frontWheel, rearWheel].map((x) => (
        <path
          key={`arch-${x}`}
          d={`M${x - 32} ${bodyBottom} a32 32 0 0 1 64 0`}
          fill="none"
          stroke="#000000"
          strokeOpacity="0.24"
          strokeWidth="6"
        />
      ))}
    </svg>
  );
}
