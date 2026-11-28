const PALETTE: [string, string][] = [
  ['#1d4ed8', '#60a5fa'], ['#dc2626', '#fca5a5'], ['#ea580c', '#fdba74'], ['#be123c', '#fda4af'],
  ['#0d9488', '#99f6e4'], ['#4f46e5', '#a5b4fc'], ['#15803d', '#86efac'], ['#7c3aed', '#c4b5fd'], ['#0369a1', '#7dd3fc']
];
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const BOTTLE = /soap|lotion|cream|syrup|sanit|sunscreen|drops|gel|shampoo|ml\)?$/i;
const DEVICE = /thermometer|monitor|strips|mask|inhaler/i;

/** Small vector pack-shot used instead of product photos (works offline, no assets). */
export function ProductArt({ name, size = 56 }: { name: string; size?: number }) {
  const [c1, c2] = PALETTE[hash(name) % PALETTE.length];
  const id = `g${hash(name)}`;
  const label = name.split(/\s+/)[0].slice(0, 11);
  const bottle = BOTTLE.test(name);
  const device = DEVICE.test(name);
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 70 56" role="img" aria-label={name}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c2} /><stop offset="1" stopColor={c1} /></linearGradient>
      </defs>
      <ellipse cx="35" cy="52" rx="26" ry="3" fill="#0b2a5e" opacity=".12" />
      {bottle ? (
        <g>
          <rect x="24" y="10" width="22" height="40" rx="6" fill={`url(#${id})`} />
          <rect x="29" y="4" width="12" height="8" rx="2" fill={c1} />
          <rect x="24" y="24" width="22" height="14" fill="#fff" opacity=".92" />
          <text x="35" y="34" textAnchor="middle" fontSize="7" fontWeight="700" fill={c1}>{label}</text>
        </g>
      ) : device ? (
        <g>
          <rect x="14" y="14" width="42" height="30" rx="6" fill={`url(#${id})`} />
          <rect x="20" y="20" width="22" height="12" rx="2" fill="#fff" opacity=".9" />
          <circle cx="48" cy="26" r="4" fill="#fff" opacity=".85" />
          <text x="31" y="29.5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill={c1}>{label.slice(0, 8)}</text>
        </g>
      ) : (
        <g>
          <path d="M10 18 40 12l20 6v28l-20 6-30-6V18Z" fill={`url(#${id})`} />
          <path d="M40 12v40l20-6V18l-20-6Z" fill="#000" opacity=".12" />
          <rect x="14" y="24" width="24" height="12" rx="1.5" fill="#fff" opacity=".93" />
          <text x="26" y="33" textAnchor="middle" fontSize="7" fontWeight="800" fill={c1}>{label}</text>
          <rect x="14" y="38" width="24" height="2" fill="#fff" opacity=".6" />
        </g>
      )}
    </svg>
  );
}
