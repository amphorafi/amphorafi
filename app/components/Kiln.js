// Hero figure: an amphora turning on the wheel while the assets it can carry
// circle it. Pure SVG and CSS, the 3D orbit sorts itself in front of and
// behind the pot.

const KIND = { Token: 'var(--terracotta)', Pool: 'var(--slate)', Vault: 'var(--ochre)', Cash: 'var(--olive)' };

const BODY = 'M118 90C60 100 34 150 40 210C46 280 100 340 128 372H172C200 340 254 280 260 210C266 150 240 100 182 90Z';
const NECK = 'M112 26H188C184 50 180 70 182 92H118C120 70 116 50 112 26Z';

function Band({ y, h, tile, dur, pattern }) {
  return (
    <g className="pot-band" style={{ '--tile': `${tile}px`, '--dur': `${dur}s` }}>
      <rect x={-tile * 2} y={y} width={300 + tile * 4} height={h} fill={`url(#${pattern})`} />
    </g>
  );
}

export default function Kiln({ assets }) {
  const n = assets.length;
  return (
    <div className="kiln" aria-hidden="true">
      <div className="kiln-stage">
        <span className="kiln-glow" />
        <div className="wheel"><span /></div>

        <svg className="pot" viewBox="0 0 300 420">
          <defs>
            <linearGradient id="kClay" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ff8a4c" />
              <stop offset="0.55" stopColor="#ec6a2f" />
              <stop offset="1" stopColor="#b84a1c" />
            </linearGradient>
            <linearGradient id="kShade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#000" stopOpacity="0.62" />
              <stop offset="0.2" stopColor="#fff3e2" stopOpacity="0.28" />
              <stop offset="0.32" stopColor="#fff3e2" stopOpacity="0.06" />
              <stop offset="0.62" stopColor="#000" stopOpacity="0.05" />
              <stop offset="0.86" stopColor="#000" stopOpacity="0.42" />
              <stop offset="1" stopColor="#000" stopOpacity="0.72" />
            </linearGradient>
            <linearGradient id="kBlack" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#0b0806" />
              <stop offset="0.25" stopColor="#3a2a20" />
              <stop offset="0.5" stopColor="#140e0a" />
              <stop offset="1" stopColor="#050403" />
            </linearGradient>
            <pattern id="kKey" width="24" height="24" patternUnits="userSpaceOnUse">
              <g fill="none" stroke="#120c08" strokeWidth="2.6" strokeLinecap="square">
                <path d="M0 21H24" />
                <path d="M21 21V3H6V15H15V9H11" />
              </g>
            </pattern>
            <pattern id="kTongue" width="14" height="30" patternUnits="userSpaceOnUse">
              <path d="M1.5 0Q7 34 12.5 0Z" fill="#120c08" />
            </pattern>
            <pattern id="kRay" width="18" height="46" patternUnits="userSpaceOnUse">
              <path d="M0 46L9 0L18 46Z" fill="#120c08" />
            </pattern>
            <pattern id="kDot" width="12" height="10" patternUnits="userSpaceOnUse">
              <circle cx="6" cy="5" r="2.2" fill="#ffd28a" />
            </pattern>
            <clipPath id="kBody"><path d={BODY} /></clipPath>
            <clipPath id="kNeck"><path d={NECK} /></clipPath>
          </defs>

          <g fill="none" stroke="url(#kBlack)" strokeWidth="13" strokeLinecap="round">
            <path d="M118 46C72 40 52 82 76 130" />
            <path d="M182 46C228 40 248 82 224 130" />
          </g>

          <path d={NECK} fill="url(#kBlack)" />
          <g clipPath="url(#kNeck)">
            <Band y={52} h={10} tile={12} dur={1.2} pattern="kDot" />
          </g>
          <rect x="98" y="10" width="104" height="18" rx="7" fill="url(#kBlack)" />

          <path d={BODY} fill="url(#kClay)" />
          <g clipPath="url(#kBody)">
            <rect x="0" y="90" width="300" height="16" fill="#120c08" />
            <Band y={106} h={30} tile={14} dur={1.4} pattern="kTongue" />
            <rect x="0" y="146" width="300" height="3" fill="#120c08" />
            <rect x="0" y="182" width="300" height="3" fill="#120c08" />
            <Band y={188} h={24} tile={24} dur={2.4} pattern="kKey" />
            <rect x="0" y="215" width="300" height="3" fill="#120c08" />
            <rect x="0" y="252" width="300" height="12" fill="#120c08" />
            <Band y={270} h={46} tile={18} dur={1.8} pattern="kRay" />
            <rect x="0" y="316" width="300" height="80" fill="#120c08" />
            <rect x="0" y="0" width="300" height="420" fill="url(#kShade)" />
          </g>

          <path d="M128 370H172L184 398H116Z" fill="url(#kBlack)" />
          <rect x="106" y="396" width="88" height="11" rx="3" fill="url(#kBlack)" />
        </svg>

        <div className="orbit">
          <span className="orbit-ring" />
          <span className="orbit-ring r2" />
          {assets.map((a, i) => (
            <div className="seat" key={a.sym} style={{ '--a': `${(360 / n) * i}deg` }}>
              <span className="orb-chip">
                <i style={{ background: KIND[a.kind] }} />
                {a.sym}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
