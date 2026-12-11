// Animasi saat scroll untuk seluruh situs:
// 1. garis progres scroll di atas layar
// 2. judul section muncul kata per kata
// 3. kartu (case study, portfolio, pricing, tim, compare) muncul berurutan,
//    gambar terbuka dari bawah dengan zoom halus
// 4. parallax ringan pada gambar kartu + kotak CTA yang membesar saat masuk
// Semuanya dimatikan bila pengguna memilih "kurangi gerakan".

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function splitWords(h: HTMLElement) {
  if (h.dataset.split) return;
  h.dataset.split = '1';
  const walk = (node: Node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const parts = (n.textContent || '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          const o = document.createElement('span'); o.className = 'mw';
          const i = document.createElement('span'); i.textContent = p;
          o.appendChild(i); frag.appendChild(o);
        });
        n.parentNode!.replaceChild(frag, n);
      } else if (n.nodeType === 1 && !(n as Element).matches('svg, br')) {
        const el = n as HTMLElement;
        // elemen inline bergaya (em, span aksen) dibungkus utuh sebagai satu "kata"
        if (el.matches('em, i, b, strong')) {
          const o = document.createElement('span'); o.className = 'mw';
          el.replaceWith(o); o.appendChild(el);
        } else walk(el);
      }
    });
  };
  walk(h);
  h.querySelectorAll<HTMLElement>('.mw > *').forEach((w, k) => w.style.setProperty('--k', String(k)));
  h.classList.add('m-words');
}

function init() {
  const root = document.getElementById('main-content') || document.body;

  // 1. progres scroll
  const bar = document.createElement('div');
  bar.className = 'm-progress'; bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  if (reduce || !('IntersectionObserver' in window)) {
    const update = () => { const h = document.documentElement; bar.style.transform = `scaleX(${h.scrollTop / Math.max(1, h.scrollHeight - innerHeight)})`; };
    addEventListener('scroll', update, { passive: true }); update();
    return;
  }

  // 2. judul kata per kata (lewati hero dan section yang punya animasi sendiri)
  const heads = [...root.querySelectorAll<HTMLElement>('h2')].filter((h) => !h.closest('.rd-hero, .proc, .mani, .rd-cta-box, dialog'));
  heads.forEach(splitWords);

  // 3. kartu berurutan
  const groups = ['#case-studies .grid', '#pf-grid', '.rd-plans', '.team', '.cmp', '.rd-faq-list', '.after-grid'];
  const items: HTMLElement[] = [];
  groups.forEach((sel) => root.querySelectorAll<HTMLElement>(sel).forEach((g) => {
    [...g.children].forEach((c, k) => {
      const el = c as HTMLElement;
      el.classList.add('m-item'); el.style.setProperty('--d', String(Math.min(k, 7)));
      if (el.querySelector('img')) el.classList.add('m-img');
      items.push(el);
    });
  }));

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('m-in'); io.unobserve(e.target);
  }), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  heads.forEach((h) => io.observe(h));
  items.forEach((i) => io.observe(i));
  root.querySelectorAll('.pulse-div').forEach((d) => io.observe(d));
  // kartu portfolio dibuat ulang saat filter dipakai: tampilkan langsung
  document.getElementById('pf-filters')?.addEventListener('click', () => setTimeout(() => root.querySelectorAll('#pf-grid > *').forEach((c) => c.classList.add('m-in')), 0));

  // 4. progres + parallax + CTA dalam satu frame
  const para = [...root.querySelectorAll<HTMLElement>('#case-studies img, #pf-grid img')];
  const cta = document.getElementById('cta-banner');
  let ticking = false;
  const frame = () => {
    ticking = false;
    const h = document.documentElement, vh = innerHeight;
    bar.style.transform = `scaleX(${h.scrollTop / Math.max(1, h.scrollHeight - vh)})`;
    for (const img of para) {
      const r = img.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) continue;
      const p = (r.top + r.height / 2 - vh / 2) / vh; // -0.5..0.5 di tengah layar
      img.style.setProperty('--py', `${(p * -18).toFixed(1)}px`);
    }
    if (cta) {
      const r = cta.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.7)));
      cta.style.setProperty('--cs', (0.92 + t * 0.08).toFixed(3));
      cta.style.setProperty('--cr', `${(48 - t * 20).toFixed(1)}px`);
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', frame);
  frame();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
