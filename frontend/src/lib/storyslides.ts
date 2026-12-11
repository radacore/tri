// Slide story (9:16) untuk pratinjau galeri "Brands we've brought to life".
// Semua brand di sini FIKTIF dan digambar sebagai SVG; nanti diganti gambar
// story asli (1080×1920) dari admin.
import { MOCKS, logo, esc, onColor, mix, type Brand } from './brandmarks';

export type StoryBrand = Brand & { category: string; acc: string; tagline: string; type: string; mocks: [string, string] };

export const STORY_BRANDS: StoryBrand[] = [
  { name: 'Morrow', mark: 'arches', category: 'Coffee roasters', tagline: 'Slow mornings, done right.', primary: '#3b2417', on: '#f6e7d0', paper: '#fffaf2', ink: '#3b2417', stage: '#efe8dc', acc: '#ff6a2b', type: 'Satoshi', mocks: ['cup', 'card'] },
  { name: 'Halden', mark: 'sprout', category: 'Outdoor gear', tagline: 'Built for the long trail.', primary: '#1f3d2c', on: '#ecf3e4', paper: '#fbfaf5', ink: '#1f3d2c', stage: '#eef0e8', acc: '#e9784a', type: 'Satoshi', mocks: ['sign', 'social'] },
  { name: 'Nexora', mark: 'orbit', category: 'SaaS', tagline: 'Data that moves with you.', primary: '#2a2fd4', on: '#eef0ff', paper: '#f7f8ff', ink: '#14163d', stage: '#e9ebfb', acc: '#18d1a0', type: 'Instrument Sans', mocks: ['app', 'card'] },
  { name: 'Saffron House', mark: 'sun', category: 'Restaurant', tagline: 'Spice, shared slowly.', primary: '#c2410c', on: '#fff1e2', paper: '#fffaf3', ink: '#43190a', stage: '#f6e9dc', acc: '#facc15', type: 'Satoshi', mocks: ['sign', 'cup'] },
  { name: 'Atelier Nord', mark: 'mono', upper: true, ls: 2, weight: 500, category: 'Fashion', tagline: 'Quiet clothes, made well.', primary: '#111111', on: '#f4f1ea', paper: '#f4f1ea', ink: '#111111', stage: '#e7e3da', acc: '#b08d57', type: 'Instrument Sans', mocks: ['card', 'social'] },
  { name: 'VitalCare', mark: 'leaf', category: 'Health clinic', tagline: 'Care that feels human.', primary: '#0f766e', on: '#e6fbf7', paper: '#f6fdfb', ink: '#0b3b37', stage: '#e3f1ee', acc: '#f472b6', type: 'Satoshi', mocks: ['app', 'sign'] },
  { name: 'Cloudgrid', mark: 'grid', category: 'Infrastructure', tagline: 'Scale without the noise.', primary: '#0b1220', on: '#e2f3ff', paper: '#f5f9ff', ink: '#0b1220', stage: '#e5edf7', acc: '#38bdf8', type: 'Instrument Sans', mocks: ['social', 'app'] },
  { name: 'Kopi Lantai', mark: 'ring', category: 'Café', tagline: 'Your second living room.', primary: '#7c2d12', on: '#fdecd8', paper: '#fff8ef', ink: '#3a1608', stage: '#f3e4d3', acc: '#16a34a', type: 'Satoshi', mocks: ['cup', 'social'] },
];

const W = 270, H = 480;
const svg = (body: string, label: string) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
const txt = (x: number, y: number, s: string, size: number, fill: string, extra = '') =>
  `<text x="${x}" y="${y}" font-family="'Instrument Sans',sans-serif" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const LBL = (s: string, c: string) => txt(20, 34, s.toUpperCase(), 8, c, 'letter-spacing="1.6" opacity=".6"');
// tempel mockup lanskap (400×300) di tengah slide tegak
const place = (m: string, y = 140) => m.replace('<svg ', `<svg x="0" y="${y}" width="${W}" height="${Math.round(W * 0.75)}" `);

const NAMES: Record<string, string> = { card: 'Stationery', cup: 'Packaging', app: 'Product UI', social: 'Social media', sign: 'Signage' };

export function storySlides(b: StoryBrand): { title: string; svg: string }[] {
  const cover = svg(`<rect width="${W}" height="${H}" fill="${b.primary}"/>
    <circle cx="${W / 2}" cy="215" r="118" fill="${b.on}" opacity=".05"/>
    ${logo(b, 'stack', b.on, b.on, 'x="35" y="160" width="200" height="108" aria-hidden="true"')}
    ${txt(W / 2, 300, b.tagline, 10, b.on, 'text-anchor="middle" opacity=".75"')}
    ${txt(W / 2, 450, 'BRAND IDENTITY · BRANDINGPULSE', 7, b.on, 'text-anchor="middle" letter-spacing="1.8" opacity=".5"')}`, `${b.name} logo`);

  const cols = [[b.primary, 'Primary'], [b.acc, 'Accent'], [mix(b.primary, b.paper, 0.55), 'Support'], [b.paper, 'Base']];
  const bandH = (H - 60) / cols.length;
  const palette = svg(`<rect width="${W}" height="${H}" fill="${b.paper}"/>${LBL('Color palette', b.ink)}
    ${cols.map(([c, n], i) => `<rect x="0" y="${60 + i * bandH}" width="${W}" height="${bandH}" fill="${c}"/>
      ${txt(20, 60 + i * bandH + bandH - 18, n, 11, onColor(c), 'font-weight="600"')}
      ${txt(W - 20, 60 + i * bandH + bandH - 18, c.toUpperCase(), 9, onColor(c), 'text-anchor="end" opacity=".7"')}`).join('')}`, `${b.name} color palette`);

  const type = svg(`<rect width="${W}" height="${H}" fill="${b.paper}"/>${LBL('Typography', b.ink)}
    <text x="18" y="210" font-family="'${b.type}',sans-serif" font-weight="700" font-size="128" letter-spacing="-4" fill="${b.primary}">Aa</text>
    ${txt(20, 250, b.type, 16, b.ink, 'font-weight="600"')}
    ${txt(20, 272, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 9, b.ink, 'opacity=".6" letter-spacing="1"')}
    ${txt(20, 288, 'abcdefghijklmnopqrstuvwxyz 0123456789', 9, b.ink, 'opacity=".6"')}
    <rect x="20" y="330" width="${W - 40}" height="1" fill="${b.ink}" opacity=".12"/>
    <text x="20" y="372" font-family="'${b.type}',sans-serif" font-weight="600" font-size="22" letter-spacing="-.6" fill="${b.ink}">${esc(b.tagline)}</text>
    ${logo(b, 'horiz', b.primary, b.ink, `x="20" y="420" width="140" height="26" aria-hidden="true"`)}`, `${b.name} typography`);

  const mock = (k: string) => svg(`<rect width="${W}" height="${H}" fill="${b.stage}"/>${LBL(NAMES[k] || 'Mockup', b.ink)}
    ${place(MOCKS[k](b))}
    ${logo(b, 'horiz', b.primary, b.ink, `x="20" y="428" width="120" height="22" aria-hidden="true"`)}
    ${txt(W - 20, 443, b.category, 8, b.ink, 'text-anchor="end" opacity=".55"')}`, `${b.name} ${NAMES[k] || 'mockup'}`);

  return [
    { title: 'Logo', svg: cover },
    { title: 'Color palette', svg: palette },
    { title: NAMES[b.mocks[0]], svg: mock(b.mocks[0]) },
    { title: 'Typography', svg: type },
    { title: NAMES[b.mocks[1]], svg: mock(b.mocks[1]) },
  ];
}
