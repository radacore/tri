// Baris "Recent work": dua panel per proyek (foto + logo, lalu contoh penerapan).
// Dipakai saat build (HTML pertama) dan di klien saat data admin disegarkan.
import { MOCKS, MARKS, logo, esc, mix, onColor, type Brand } from './brandmarks';
import type { PortfolioCard } from './portfolio';

const PAL = ['#0158fe', '#14532d', '#1e1b4b', '#7c2d12', '#9d174d', '#0f766e', '#27272a', '#4c1d95'];
const MARK_KEYS = Object.keys(MARKS);

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Nama brand pendek untuk logo: "Nexora SaaS" → "Nexora". */
const brandName = (t: string) => {
  const w = t.trim().split(/\s+/);
  return w.length > 2 ? w.slice(0, 2).join(' ') : w.length === 2 && /^(saas|studio|co|inc|app)$/i.test(w[1]) ? w[0] : t.trim();
};

export function brandFor(p: PortfolioCard): Brand {
  const h = hash(p.title || 'brand');
  const primary = PAL[h % PAL.length];
  return {
    name: brandName(p.title || 'Brand'),
    mark: MARK_KEYS[(h >>> 4) % MARK_KEYS.length],
    weight: 600,
    primary,
    on: onColor(primary),
    paper: '#ffffff',
    ink: '#0d0d0e',
    stage: mix(primary, '#ffffff', 0.88),
  };
}

const MOCK_BY_CAT: Record<string, string[]> = {
  tech: ['app', 'social'],
  saas: ['app', 'social'],
  'f&b': ['cup', 'sign'],
  food: ['cup', 'sign'],
  fashion: ['card', 'sign'],
  health: ['social', 'card'],
};

function mockFor(p: PortfolioCard, b: Brand) {
  const h = hash(p.title || '');
  const list = MOCK_BY_CAT[(p.category || '').toLowerCase()] || ['card', 'app', 'social', 'sign'];
  return MOCKS[list[h % list.length]](b);
}

export function workRowHTML(p: PortfolioCard, i: number): string {
  const b = brandFor(p);
  const cat = (p.category || '').trim();
  const desc = (p.description || '').trim();
  const mark = logo(b, 'horiz', '#ffffff', '#ffffff', 'class="wk-logo" aria-hidden="true"');
  return `<article class="wk-row" data-category="${esc(cat)}" data-i="${i}">
    <div class="wk-pair">
      <button type="button" class="wk-pan wk-hero" data-full="${esc(p.image_url)}" data-title="${esc(p.title)}" aria-label="View ${esc(p.title)}">
        <img src="${esc(p.image_url)}" alt="" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" width="800" height="500" />
        <span class="wk-tint" style="--b:${b.primary}" aria-hidden="true"></span>
        ${mark}
      </button>
      <div class="wk-pan wk-app" aria-hidden="true">${mockFor(p, b)}</div>
    </div>
    <p class="wk-cap"><span class="ar" aria-hidden="true">→</span><b>${esc(p.title)}</b>${cat ? `<span class="sep">·</span><span>${esc(cat)}</span>` : ''}${desc ? `<span class="sep max-sm">·</span><span class="d">${esc(desc)}</span>` : ''}</p>
  </article>`;
}
