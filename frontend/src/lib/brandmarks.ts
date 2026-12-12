// Mesin logo kecil untuk demo redesign (Process, Studio, Designers).
// Semua dibuat sebagai SVG string di klien, tanpa gambar eksternal.
export type Brand = {
  name: string; mark: string; font?: string; weight?: number; ls?: number; upper?: boolean; italic?: boolean;
  primary: string; on: string; paper: string; ink: string; stage: string;
};
export const SANS = "'Instrument Sans',sans-serif";
export const SERIF = "'Satoshi',sans-serif"; // font judul situs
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
  bubbles: (c) => `<circle cx="16" cy="25" r="12" fill="${c}"/><circle cx="32" cy="14" r="7.5" fill="${c}"/><circle cx="35" cy="34" r="5" fill="${c}"/>`,
  crest: (c) => `<path d="M22 3l16 6v12c0 10-7 17-16 20C13 38 6 31 6 21V9z" fill="none" stroke="${c}" stroke-width="3.2" stroke-linejoin="round"/><path d="M15 17h14M22 17v14" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>`,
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
// Efek "soft realism" bersama: bayangan berlapis, kilau cahaya, bayangan silinder, tekstur kain/kertas.
// Setiap SVG mendapat id unik; isi mockup memakai token @@ (mis. url(#@@s)).
let fxN = 0;
const FX = (k: string) => `<defs>
<filter id="${k}s" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="12" stdDeviation="11" flood-color="#0b1020" flood-opacity=".17"/><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#0b1020" flood-opacity=".13"/></filter>
<filter id="${k}m" x="-25%" y="-25%" width="150%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#0b1020" flood-opacity=".14"/><feDropShadow dx="0" dy="1" stdDeviation=".8" flood-color="#0b1020" flood-opacity=".1"/></filter>
<filter id="${k}b" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="${k}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
<filter id="${k}t" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<linearGradient id="${k}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".13"/></linearGradient>
<linearGradient id="${k}c" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".24" stop-color="#fff" stop-opacity=".26"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
<linearGradient id="${k}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="${k}v" cx=".5" cy=".36" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".06"/></radialGradient>
</defs>`;
const SV = (c: string) => { const k = `fx${++fxN}`; return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${FX(k)}${c.replace(/@@/g, k)}</svg>`; };
const BG = (c: string) => `<rect width="400" height="300" fill="${c}"/><rect width="400" height="300" fill="url(#@@v)"/>`;
const GROUND = (cx: number, cy: number, rx: number, o = 0.22) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${Math.max(5, rx * 0.07)}" fill="#0b1020" opacity="${o}" filter="url(#@@b)"/>`;
const SHEEN = (shape: string) => shape.replace(/fill="[^"]*"/, 'fill="url(#@@l)"').replace(/filter="[^"]*"/, '');
const GRAIN = (shape: string, o = 0.1) => shape.replace(/fill="[^"]*"/, `fill="#000" opacity="${o}" filter="url(#@@t)"`).replace(/stroke="[^"]*"/, '');
let gid = 0;
export const uid = (p = 'g') => p + ++gid;
export const MOCKS: Record<string, (b: Brand) => string> = {
  logo: (b) => SV(`<rect width="400" height="300" fill="${b.paper}"/><rect width="400" height="300" fill="url(#@@v)" opacity=".5"/>${logo(b, 'horiz', b.primary, b.ink, at(50, 110, 300, 80))}`),
  card: (b) => {
    const back = `<rect x="130" y="70" width="220" height="130" rx="6" fill="${b.paper}"/>`, front = `<rect x="60" y="108" width="220" height="130" rx="6" fill="${b.primary}"/>`;
    return SV(`${BG(b.stage)}${GROUND(205, 250, 150)}
    <g transform="rotate(-7 240 150)"><g filter="url(#@@s)">${back}</g>${GRAIN(back, 0.05)}<rect x="148" y="150" width="80" height="5" rx="2.5" fill="${b.ink}" opacity=".7"/><rect x="148" y="162" width="110" height="4" rx="2" fill="${b.ink}" opacity=".28"/><rect x="148" y="172" width="92" height="4" rx="2" fill="${b.ink}" opacity=".28"/>${logo(b, 'horiz', b.primary, b.ink, at(146, 86, 120, 24))}${SHEEN(back)}</g>
    <g transform="rotate(5 170 165)"><g filter="url(#@@s)">${front}</g>${logo(b, 'stack', b.on, b.on, at(100, 124, 140, 80))}${SHEEN(front)}</g>`);
  },
  app: (b) => { const id = uid(); let ic = ''; for (let i = 0; i < 16; i++) { if (i === 5) continue; ic += `<rect x="${140 + (i % 4) * 32}" y="${60 + Math.floor(i / 4) * 44}" width="22" height="22" rx="6" fill="rgba(255,255,255,${0.12 + (i % 3) * 0.05})"/>`; }
    return SV(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.primary}"/><stop offset="1" stop-color="#121214"/></linearGradient></defs>${BG(b.stage)}
    <rect x="117" y="70" width="3" height="26" rx="1.5" fill="#2a2a2e"/><rect x="280" y="84" width="3" height="40" rx="1.5" fill="#2a2a2e"/>
    <rect x="120" y="22" width="160" height="320" rx="28" fill="#0d0d0e" filter="url(#@@s)"/><rect x="121.5" y="23.5" width="157" height="317" rx="26.5" fill="none" stroke="#3a3a40" stroke-width="1.5"/><rect x="128" y="30" width="144" height="304" rx="22" fill="url(#${id})"/>
    <rect x="182" y="38" width="36" height="10" rx="5" fill="#000"/>${ic}${logo(b, 'icon', b.on, b.primary, at(172, 104, 22, 22))}<text x="183" y="137" text-anchor="middle" font-family="${SANS}" font-size="6" fill="#fff">${esc(b.name.slice(0, 10))}</text>
    <path d="M128 30h144v120L128 250z" fill="url(#@@g)"/>
    <g filter="url(#@@m)">${logo(b, 'icon', b.primary, b.on, at(296, 186, 80, 80))}</g><rect x="296" y="186" width="80" height="80" rx="19" fill="url(#@@l)"/>`); },
  social: (b) => SV(`${BG(b.stage)}<rect x="110" y="16" width="180" height="290" rx="14" fill="#fff" filter="url(#@@s)"/><circle cx="128" cy="35" r="8" fill="${b.primary}"/><rect x="142" y="31" width="56" height="7" rx="3.5" fill="#0d0d0e" opacity=".6"/><rect x="110" y="54" width="180" height="180" fill="${b.primary}"/><rect x="110" y="54" width="180" height="180" fill="url(#@@l)" opacity=".7"/>${logo(b, 'stack', b.on, b.on, at(138, 100, 124, 70))}<text x="200" y="206" text-anchor="middle" font-family="${SANS}" font-size="9" font-weight="600" letter-spacing="2" fill="${b.on}" opacity=".8">NOW OPEN</text><path d="M122 252c0-4 6-6 8-2 2-4 8-2 8 2 0 5-8 9-8 9s-8-4-8-9z" fill="#ff4a1c"/><rect x="146" y="250" width="70" height="6" rx="3" fill="#0d0d0e" opacity=".25"/>`),
  cup: (b) => {
    const body = `<path d="M148 84h104l-15 180q-37 8-74 0z" fill="${b.paper}"/>`, sleeve = `<path d="M154 140h92l-6 74h-80z" fill="${b.primary}"/>`;
    return SV(`${BG(b.stage)}${GROUND(200, 268, 78, 0.28)}
    <g filter="url(#@@s)">${body}</g>${sleeve}<g transform="translate(182 159) scale(.82)">${(MARKS[b.mark] || MARKS.ring)(b.on)}</g>
    <path d="M148 84h104l-15 180q-37 8-74 0z" fill="url(#@@c)"/>
    <rect x="140" y="70" width="120" height="18" rx="6" fill="${b.ink}"/><rect x="140" y="70" width="120" height="18" rx="6" fill="url(#@@c)"/><rect x="146" y="71.5" width="108" height="2.5" rx="1.25" fill="#fff" opacity=".22"/><path d="M164 70q36-12 72 0z" fill="${b.ink}"/>`);
  },
  sign: (b) => { let aw = ''; for (let i = 0; i < 10; i++) aw += `<path d="M${60 + i * 28} 120h28v26q-14 10-28 0z" fill="${i % 2 ? b.on : b.primary}"/>`;
    return SV(`${BG(b.stage)}<rect x="0" y="282" width="400" height="18" fill="#000" opacity=".06"/>
    <rect x="40" y="60" width="320" height="260" fill="${b.paper}" filter="url(#@@s)"/><rect x="40" y="60" width="320" height="260" fill="#000" opacity=".05" filter="url(#@@t)"/>
    <rect x="104" y="72" width="192" height="40" rx="4" fill="${b.primary}" filter="url(#@@m)"/>${logo(b, 'horiz', b.on, b.on, at(120, 78, 160, 28))}<rect x="104" y="72" width="192" height="40" rx="4" fill="url(#@@l)"/>
    <rect x="56" y="118" width="288" height="4" fill="#0d0d0e" opacity=".25"/>${aw}<rect x="60" y="120" width="280" height="36" fill="url(#@@c)" opacity=".5"/><rect x="60" y="146" width="280" height="12" fill="#0b1020" opacity=".18" filter="url(#@@f)"/>
    <rect x="70" y="170" width="150" height="130" fill="#1c1c1f" opacity=".9"/><rect x="240" y="170" width="90" height="130" fill="#1c1c1f" opacity=".95"/>
    <path d="M70 170h44l-44 70zM132 170h22l-84 130h-0v-34z" fill="#fff" opacity=".07"/><path d="M240 170h30l-30 50z" fill="#fff" opacity=".06"/><circle cx="252" cy="236" r="3" fill="${b.on}"/>`); },
  board: (b) => {
    const fname = (b.font || SANS).split(',')[0].replace(/'/g, '');
    const t = (x: number, y: number, w: number, h: number, fill: string, f = 'm') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" filter="url(#@@${f})"/>`;
    const sw = [b.primary, b.ink, b.on === '#ffffff' ? '#f4f1ea' : b.on, b.stage];
    return SV(`${BG('#eef0f4')}
      ${t(12, 12, 182, 172, b.paper)}${logo(b, 'stack', b.primary, b.ink, at(28, 44, 150, 82))}
      <text x="24" y="170" font-family="${SANS}" font-size="8" letter-spacing="1.4" fill="${b.ink}" opacity=".45">PRIMARY LOGO</text>
      ${t(202, 12, 186, 82, b.primary)}<rect x="202" y="12" width="186" height="82" rx="10" fill="url(#@@l)"/>${logo(b, 'horiz', b.on, b.on, at(222, 34, 146, 38))}
      ${t(202, 102, 90, 82, b.paper)}${sw.map((c, k) => `<rect x="${210 + k * 19}" y="112" width="16" height="50" rx="4" fill="${c}" stroke="rgba(0,0,0,.08)"/>`).join('')}
      <text x="210" y="176" font-family="${SANS}" font-size="7.5" letter-spacing="1.2" fill="${b.ink}" opacity=".45">PALETTE</text>
      ${t(298, 102, 90, 82, b.paper)}<text x="343" y="148" text-anchor="middle" font-family="${b.font || SANS}" font-weight="${b.weight ?? 600}" font-size="34" fill="${b.ink}">Aa</text>
      <text x="343" y="172" text-anchor="middle" font-family="${SANS}" font-size="7.5" fill="${b.ink}" opacity=".5">${esc(fname)}</text>
      <rect x="12" y="192" width="96" height="96" rx="10" fill="${b.stage}"/><g filter="url(#@@m)"><g transform="translate(30 210)"><svg width="60" height="60" viewBox="0 0 100 100">${logo(b, 'icon', b.primary, b.on, 'width="100" height="100"').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g></g><rect x="30" y="210" width="60" height="60" rx="14.4" fill="url(#@@l)"/>
      <rect x="116" y="192" width="272" height="96" rx="10" fill="${b.stage}"/>
      <g transform="rotate(-6 210 240)">${t(150, 206, 120, 70, b.paper)}<rect x="162" y="252" width="44" height="4" rx="2" fill="${b.ink}" opacity=".6"/><rect x="162" y="261" width="64" height="3" rx="1.5" fill="${b.ink}" opacity=".25"/>${logo(b, 'horiz', b.primary, b.ink, at(160, 214, 90, 20))}<rect x="150" y="206" width="120" height="70" rx="10" fill="url(#@@l)"/></g>
      <g transform="rotate(5 320 240)">${t(262, 204, 112, 68, b.primary)}${logo(b, 'stack', b.on, b.on, at(288, 212, 60, 44))}<rect x="262" y="204" width="112" height="68" rx="10" fill="url(#@@l)"/></g>`);
  },
  web: (b) => SV(`${BG(b.stage)}<rect x="40" y="34" width="320" height="236" rx="10" fill="${b.paper}" filter="url(#@@s)"/>
    <rect x="40" y="34" width="320" height="22" rx="10" fill="#e9ecf2"/><rect x="40" y="46" width="320" height="10" fill="#e9ecf2"/><circle cx="54" cy="45" r="3.5" fill="#ff6159"/><circle cx="66" cy="45" r="3.5" fill="#ffbd2e"/><circle cx="78" cy="45" r="3.5" fill="#28c941"/><rect x="150" y="40" width="100" height="10" rx="5" fill="#fff"/>
    ${logo(b, 'horiz', b.primary, b.ink, at(56, 64, 90, 20))}<rect x="250" y="70" width="28" height="4" rx="2" fill="${b.ink}" opacity=".35"/><rect x="286" y="70" width="28" height="4" rx="2" fill="${b.ink}" opacity=".35"/><rect x="322" y="66" width="24" height="12" rx="6" fill="${b.primary}"/>
    <rect x="56" y="108" width="150" height="12" rx="3" fill="${b.ink}" opacity=".85"/><rect x="56" y="126" width="120" height="12" rx="3" fill="${b.ink}" opacity=".85"/><rect x="56" y="148" width="140" height="5" rx="2.5" fill="${b.ink}" opacity=".3"/><rect x="56" y="158" width="110" height="5" rx="2.5" fill="${b.ink}" opacity=".3"/><rect x="56" y="176" width="70" height="20" rx="10" fill="${b.primary}" filter="url(#@@m)"/>
    <rect x="222" y="100" width="122" height="104" rx="10" fill="${b.primary}"/><rect x="222" y="100" width="122" height="104" rx="10" fill="url(#@@l)"/>${logo(b, 'icon', b.on, b.primary, at(258, 128, 50, 50))}
    <rect x="56" y="218" width="88" height="40" rx="8" fill="${b.stage}"/><rect x="156" y="218" width="88" height="40" rx="8" fill="${b.stage}"/><rect x="256" y="218" width="88" height="40" rx="8" fill="${b.stage}"/>`),
  poster: (b) => {
    const p = `<rect x="128" y="18" width="144" height="262" rx="2" fill="${b.primary}"/>`;
    return SV(`${BG(b.stage)}<g filter="url(#@@s)">${p}</g>${GRAIN(p, 0.09)}<circle cx="200" cy="112" r="56" fill="${b.on}" opacity=".12"/>${logo(b, 'icon', b.on, b.primary, at(168, 80, 64, 64))}
    ${logo(b, 'horiz', b.on, b.on, at(146, 196, 108, 26))}<rect x="160" y="236" width="80" height="4" rx="2" fill="${b.on}" opacity=".55"/><rect x="172" y="246" width="56" height="4" rx="2" fill="${b.on}" opacity=".35"/>${SHEEN(p)}
    <rect x="182" y="10" width="36" height="16" rx="1" fill="#fff" opacity=".55" transform="rotate(-4 200 18)"/>`);
  },
  tote: (b) => {
    // kanvas diberi rona warna brand agar selaras dengan latar & palet
    const cloth = mix(b.primary, '#f4f2ee', 0.86), strap = mix(b.primary, '#e4e0d8', 0.7);
    const bag = `<path d="M122 100h156l10 180H112z" fill="${cloth}"/>`;
    return SV(`${BG(b.stage)}${GROUND(200, 282, 104, 0.26)}
    <path d="M168 104V78a32 32 0 0 1 64 0v26" fill="none" stroke="${strap}" stroke-width="10" filter="url(#@@m)"/><path d="M168 104V78a32 32 0 0 1 64 0v26" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2" transform="translate(-2 0)"/>
    <g filter="url(#@@s)">${bag}</g>${GRAIN(bag, 0.16)}<path d="M122 112h157" stroke="#000" stroke-opacity=".12" stroke-dasharray="3 3"/>
    ${logo(b, 'stack', b.primary, b.ink, at(140, 140, 120, 90))}
    <clipPath id="@@x"><path d="M122 100h156l10 180H112z"/></clipPath><g clip-path="url(#@@x)">
    <path d="M150 104q-8 90 -20 176" stroke="#000" stroke-opacity=".08" stroke-width="10" fill="none" filter="url(#@@f)"/><path d="M254 104q10 90 24 176" stroke="#fff" stroke-opacity=".25" stroke-width="12" fill="none" filter="url(#@@f)"/></g>
    <path d="M122 100h156l10 180H112z" fill="url(#@@c)" opacity=".7"/>`);
  },
  shirt: (b) => {
    const tee = `<path d="M160 40l-62 26-26 58 40 16 12-26v156h152V114l12 26 40-16-26-58-62-26q-8 22-40 22t-40-22z" fill="${b.primary}"/>`;
    return SV(`${BG(b.stage)}<g filter="url(#@@s)">${tee}</g>${GRAIN(tee, 0.13)}
    <path d="M160 40q8 22 40 22t40-22" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="5"/><path d="M160 40q8 22 40 22t40-22" fill="none" stroke="${b.on}" stroke-opacity=".25" stroke-width="2"/>
    <clipPath id="@@x"><path d="M160 40l-62 26-26 58 40 16 12-26v156h152V114l12 26 40-16-26-58-62-26q-8 22-40 22t-40-22z"/></clipPath><g clip-path="url(#@@x)">
    <path d="M124 114v40M276 114v40" stroke="#000" stroke-opacity=".14" stroke-width="3" fill="none" filter="url(#@@f)"/>
    <path d="M150 180q20 40 6 100M246 170q-14 50 0 110" stroke="#000" stroke-opacity=".14" stroke-width="9" fill="none" filter="url(#@@f)"/><path d="M226 100q-6 70 12 180" stroke="#fff" stroke-opacity=".18" stroke-width="12" fill="none" filter="url(#@@f)"/></g>
    ${logo(b, 'horiz', b.on, b.on, at(150, 120, 100, 26))}${SHEEN(tee)}`);
  },
  sticker: (b) => SV(`${BG(b.stage)}<rect x="56" y="46" width="288" height="208" rx="16" fill="#2b2f38" filter="url(#@@s)"/><rect x="56" y="46" width="288" height="208" rx="16" fill="url(#@@l)" opacity=".6"/><rect x="56.5" y="46.5" width="287" height="207" rx="15.5" fill="none" stroke="rgba(255,255,255,.08)"/>
    <g transform="rotate(-10 150 130)"><circle cx="150" cy="130" r="50" fill="#fff" filter="url(#@@m)"/><circle cx="150" cy="130" r="44" fill="${b.primary}"/>${logo(b, 'icon', b.primary, b.on, at(124, 104, 52, 52))}<circle cx="150" cy="130" r="50" fill="url(#@@l)"/></g>
    <g transform="rotate(8 262 182)"><rect x="196" y="156" width="134" height="52" rx="26" fill="#fff" filter="url(#@@m)"/>${logo(b, 'horiz', b.primary, b.ink, at(212, 168, 102, 28))}<rect x="196" y="156" width="134" height="52" rx="26" fill="url(#@@l)"/></g>`),
};

