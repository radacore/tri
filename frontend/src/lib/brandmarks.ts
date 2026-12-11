// Mesin logo kecil untuk demo redesign (Process, Studio, Designers).
// Semua dibuat sebagai SVG string di klien, tanpa gambar eksternal.
export type Brand = {
  name: string; mark: string; font?: string; weight?: number; ls?: number; upper?: boolean; italic?: boolean;
  primary: string; on: string; paper: string; ink: string; stage: string;
};
export const SANS = "'Instrument Sans',sans-serif";
export const SERIF = "'Plus Jakarta Sans',sans-serif"; // font judul situs
export const MARKS: Record<string, (c: string) => string> = {
  wave: (c) => `<path d="M4 30c6-8 12-8 18 0s12 8 18 0" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M4 18c6-8 12-8 18 0s12 8 18 0" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" opacity=".5"/>`,
  sun: (c) => `<circle cx="22" cy="24" r="11" fill="${c}"/><path d="M2 29h40" stroke="${c}" stroke-width="4"/><path d="M6 35h32M12 41h20" stroke="${c}" stroke-width="3" opacity=".6"/>`,
  leaf: (c) => `<path d="M6 38C6 18 20 6 38 6c0 18-12 32-32 32z" fill="${c}"/>`,
  orbit: (c) => `<circle cx="22" cy="22" r="7" fill="${c}"/><ellipse cx="22" cy="22" rx="19" ry="9" fill="none" stroke="${c}" stroke-width="3.5" transform="rotate(-25 22 22)"/>`,
  mono: (c) => `<rect x="3" y="3" width="38" height="38" fill="none" stroke="${c}" stroke-width="1.5"/><path d="M11 33V12l11 14 11-14v21" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/>`,
  sprout: (c) => `<path d="M22 42V22" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M22 24c0-10-8-16-16-16 0 10 8 16 16 16zM22 20c0-8 6-14 16-14 0 8-6 14-16 14z" fill="${c}"/>`,
  grid: (c) => `<rect x="4" y="4" width="16" height="16" rx="3" fill="${c}"/><rect x="24" y="4" width="16" height="16" rx="8" fill="${c}" opacity=".5"/><rect x="4" y="24" width="16" height="16" rx="8" fill="${c}" opacity=".5"/><rect x="24" y="24" width="16" height="16" rx="3" fill="${c}"/>`,
  bolt: (c) => `<path d="M25 2L8 26h12l-3 16 19-26H24z" fill="${c}"/>`,
  ring: (c) => `<circle cx="22" cy="22" r="16" fill="none" stroke="${c}" stroke-width="7"/><circle cx="22" cy="22" r="5" fill="${c}"/>`,
  spark: (c) => `<path d="M22 2c2 12 8 18 20 20-12 2-18 8-20 20-2-12-8-18-20-20 12-2 18-8 20-20z" fill="${c}"/>`,
  arches: (c) => `<path d="M5 37A8.5 8.5 0 0 1 22 37A8.5 8.5 0 0 1 39 37" fill="none" stroke="${c}" stroke-width="6"/><circle cx="22" cy="17" r="4.5" fill="${c}"/>`,
};
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]!));
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const lum = (h: string) => { const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); const [r, g, b] = hex(h); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export const onColor = (h: string) => (lum(h) > 0.42 ? '#0d0d0e' : '#ffffff');
export const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function logo(b: Brand, layout: 'icon' | 'horiz' | 'stack', markC: string, textC: string, attrs = 'role="img" aria-label="' + esc(b.name) + ' logo"') {
  const f = b.font || SANS, fs = b.italic ? ' font-style="italic"' : '', w = b.weight ?? 600, ls = b.ls ?? -0.6, txt = esc(b.upper ? b.name.toUpperCase() : b.name), n = Math.max(b.name.length, 1);
  const mk = MARKS[b.mark] || MARKS.ring;
  if (layout === 'icon') return `<svg viewBox="0 0 100 100" ${attrs}><rect width="100" height="100" rx="24" fill="${markC}"/><g transform="translate(22 22) scale(1.27)">${mk(textC)}</g></svg>`;
  if (layout === 'horiz') return `<svg viewBox="0 0 320 60" ${attrs}><g transform="translate(4 8)">${mk(markC)}</g><text x="60" y="31" dominant-baseline="central" font-family="${f}"${fs} font-weight="${w}" font-size="${Math.min(30, 420 / n)}" letter-spacing="${ls}" fill="${textC}">${txt}</text></svg>`;
  return `<svg viewBox="0 0 240 130" ${attrs}><g transform="translate(98 6)">${mk(markC)}</g><text x="120" y="96" text-anchor="middle" dominant-baseline="central" font-family="${f}"${fs} font-weight="${w}" font-size="${Math.min(28, 330 / n)}" letter-spacing="${ls}" fill="${textC}">${txt}</text></svg>`;
}
const at = (x: number, y: number, w: number, h: number) => `x="${x}" y="${y}" width="${w}" height="${h}" aria-hidden="true"`;
const SV = (c: string) => `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${c}</svg>`;
let gid = 0;
export const uid = (p = 'g') => p + ++gid;
export const MOCKS: Record<string, (b: Brand) => string> = {
  logo: (b) => SV(`<rect width="400" height="300" fill="${b.paper}"/>${logo(b, 'horiz', b.primary, b.ink, at(50, 110, 300, 80))}`),
  card: (b) => SV(`<rect width="400" height="300" fill="${b.stage}"/><ellipse cx="200" cy="252" rx="150" ry="12" fill="#000" opacity=".07"/>
    <g transform="rotate(-7 240 150)"><rect x="130" y="70" width="220" height="130" rx="6" fill="${b.paper}" stroke="rgba(0,0,0,.06)"/><rect x="148" y="150" width="80" height="5" rx="2.5" fill="${b.ink}" opacity=".7"/><rect x="148" y="162" width="110" height="4" rx="2" fill="${b.ink}" opacity=".28"/><rect x="148" y="172" width="92" height="4" rx="2" fill="${b.ink}" opacity=".28"/>${logo(b, 'horiz', b.primary, b.ink, at(146, 86, 120, 24))}</g>
    <g transform="rotate(5 170 165)"><rect x="60" y="108" width="220" height="130" rx="6" fill="${b.primary}"/>${logo(b, 'stack', b.on, b.on, at(100, 124, 140, 80))}</g>`),
  app: (b) => { const id = uid(); let ic = ''; for (let i = 0; i < 16; i++) { if (i === 5) continue; ic += `<rect x="${140 + (i % 4) * 32}" y="${60 + Math.floor(i / 4) * 44}" width="22" height="22" rx="6" fill="rgba(255,255,255,${0.12 + (i % 3) * 0.05})"/>`; }
    return SV(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.primary}"/><stop offset="1" stop-color="#121214"/></linearGradient></defs><rect width="400" height="300" fill="${b.stage}"/><rect x="120" y="22" width="160" height="320" rx="28" fill="#0d0d0e"/><rect x="128" y="30" width="144" height="304" rx="22" fill="url(#${id})"/>${ic}${logo(b, 'icon', b.on, b.primary, at(172, 104, 22, 22))}<text x="183" y="137" text-anchor="middle" font-family="${SANS}" font-size="6" fill="#fff">${esc(b.name.slice(0, 10))}</text>${logo(b, 'icon', b.primary, b.on, at(296, 186, 80, 80))}`); },
  social: (b) => SV(`<rect width="400" height="300" fill="${b.stage}"/><rect x="110" y="16" width="180" height="290" rx="12" fill="#fff"/><circle cx="128" cy="35" r="8" fill="${b.primary}"/><rect x="142" y="31" width="56" height="7" rx="3.5" fill="#0d0d0e" opacity=".6"/><rect x="110" y="54" width="180" height="180" fill="${b.primary}"/>${logo(b, 'stack', b.on, b.on, at(138, 100, 124, 70))}<text x="200" y="206" text-anchor="middle" font-family="${SANS}" font-size="9" font-weight="600" letter-spacing="2" fill="${b.on}" opacity=".8">NOW OPEN</text><path d="M122 252c0-4 6-6 8-2 2-4 8-2 8 2 0 5-8 9-8 9s-8-4-8-9z" fill="#ff4a1c"/><rect x="146" y="250" width="70" height="6" rx="3" fill="#0d0d0e" opacity=".25"/>`),
  cup: (b) => SV(`<rect width="400" height="300" fill="${b.stage}"/><ellipse cx="200" cy="270" rx="70" ry="9" fill="#000" opacity=".08"/><path d="M148 84h104l-15 180q-37 8-74 0z" fill="${b.paper}" stroke="rgba(0,0,0,.07)"/><rect x="140" y="70" width="120" height="18" rx="6" fill="${b.ink}"/><path d="M154 140h92l-6 74h-80z" fill="${b.primary}"/><g transform="translate(182 159) scale(.82)">${(MARKS[b.mark] || MARKS.ring)(b.on)}</g>`),
  sign: (b) => { let aw = ''; for (let i = 0; i < 10; i++) aw += `<path d="M${60 + i * 28} 120h28v26q-14 10-28 0z" fill="${i % 2 ? b.on : b.primary}"/>`;
    return SV(`<rect width="400" height="300" fill="${b.stage}"/><rect x="40" y="60" width="320" height="260" fill="${b.paper}"/><rect x="104" y="72" width="192" height="40" rx="4" fill="${b.primary}"/>${logo(b, 'horiz', b.on, b.on, at(120, 78, 160, 28))}${aw}<rect x="70" y="170" width="150" height="130" fill="#1c1c1f" opacity=".88"/><rect x="240" y="170" width="90" height="130" fill="#1c1c1f" opacity=".95"/><circle cx="252" cy="236" r="3" fill="${b.on}"/>`); },
};
