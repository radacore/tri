import { API } from "./api";

// Website Identity: override teks & gambar landing dari admin (/identity).
// API mati = konten bawaan (fallback HTML) tetap tampil.
type Settings = Record<string, any>;
let cache: Settings | null = null;

export async function loadSite(): Promise<Settings> {
  if (cache) return cache;
  try {
    // no-store: jangan biarkan browser heuristic-cache; preview admin
    // harus selalu baca nilai terbaru setelah save
    const r = await fetch(`${API}/settings`, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      cache = (j && (j.data ?? j)) || {};
    }
  } catch {
    /* offline — pakai fallback */
  }
  cache = cache ?? {};
  return cache;
}

function get(obj: any, path: string): any {
  return path
    .split(".")
    .reduce((o, k) => (o == null ? o : o[k]), obj);
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSafeHref(v: string): boolean {
  const s = v.trim().toLowerCase();
  if (!s || s.startsWith("//")) return false;
  return (
    s.startsWith("https://") ||
    s.startsWith("http://") ||
    s.startsWith("mailto:") ||
    s.startsWith("tel:") ||
    s.startsWith("/") ||
    s.startsWith("#")
  );
}

function isSafeSrc(v: string): boolean {
  const s = v.trim().toLowerCase();
  if (!s || s.startsWith("//")) return false;
  return s.startsWith("https://") || s.startsWith("http://") || s.startsWith("/");
}

export function applySite(s: Settings) {
  // tombol chat: nomor WhatsApp dari admin (contact.wa_number)
  const wa = String(get(s, "contact.wa_number") || "").replace(/\D/g, "");
  if (wa.length >= 8) document.querySelectorAll("[data-site-wa]").forEach((el) => {
    const msg = el.getAttribute("data-site-wa") || "";
    el.setAttribute("href", `https://wa.me/${wa}${msg ? `?text=${encodeURIComponent(msg)}` : ""}`);
    el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener");
  });
  document.querySelectorAll("[data-site]").forEach((el) => {
    const v = get(s, el.getAttribute("data-site") || "");
    if (typeof v !== "string" || v === "") return;
    // teks sama dengan yang sudah ada: biarkan, supaya animasi kata tidak hilang
    if ((el.textContent || "").replace(/\s+/g, " ").trim() === v.replace(/\s+/g, " ").trim()) return;
    const hot = Number(el.getAttribute("data-hot") || 0);
    if (hot > 0) {
      // N kata terakhir diberi aksen gradien oranye
      const w = v.trim().split(/\s+/);
      const e = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const a = w.slice(0, Math.max(0, w.length - hot)).join(" "), b = w.slice(-hot).join(" ");
      el.innerHTML = (a ? e(a) + " " : "") + '<span class="hot">' + e(b) + "</span>";
    } else el.textContent = v;
  });
  // harga dalam cents -> "$49"
  document.querySelectorAll("[data-site-price]").forEach((el) => {
    const v = get(s, el.getAttribute("data-site-price") || "");
    if (typeof v === "number" && v > 0) {
      const usd = v / 100;
      el.textContent = "$" + (Number.isInteger(usd) ? String(usd) : usd.toFixed(2));
    }
  });
  document.querySelectorAll("[data-site-href]").forEach((el) => {
    const v = get(s, el.getAttribute("data-site-href") || "");
    if (typeof v === "string" && isSafeHref(v))
      el.setAttribute("href", v.trim());
  });
  // tampil/sembunyi elemen (toggle sosmed footer); default tampil bila key belum ada
  document.querySelectorAll("[data-site-show]").forEach((el) => {
    const v = get(s, el.getAttribute("data-site-show") || "");
    (el as HTMLElement).style.display = v === false ? "none" : "";
  });
  // placeholder input/textarea
  document.querySelectorAll("[data-site-ph]").forEach((el) => {
    const v = get(s, el.getAttribute("data-site-ph") || "");
    if (typeof v === "string" && v !== "")
      (el as HTMLInputElement | HTMLTextAreaElement).placeholder = v;
  });
  // <form action> (mailto tujuan)
  document.querySelectorAll("[data-site-form]").forEach((el) => {
    const v = get(s, el.getAttribute("data-site-form") || "");
    if (typeof v === "string" && isSafeHref(v))
      el.setAttribute("action", v.trim());
  });
  document.querySelectorAll("meta[data-site-content]").forEach((el) => {
    const v = get(s, el.getAttribute("data-site-content") || "");
    if (typeof v === "string" && v !== "")
      el.setAttribute("content", v);
  });
  document.querySelectorAll<HTMLImageElement>("[data-site-src]").forEach(
    (el) => {
      const v = get(s, el.getAttribute("data-site-src") || "");
      if (typeof v === "string" && isSafeSrc(v)) el.src = v.trim();
    }
  );
  // daftar fitur pricing: render ulang penuh agar tambah/kurang baris ikut
  document.querySelectorAll("[data-site-features]").forEach((ul) => {
    const arr = get(s, ul.getAttribute("data-site-features") || "");
    if (!Array.isArray(arr) || arr.length === 0) return;
    ul.innerHTML = arr
      .map(
        (f) =>
          `<li class="flex gap-2.5"><svg class="mt-0.5 h-4 w-4 shrink-0 text-primary" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M4 10.5 8.5 15 16 6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${escHtml(String(f))}</span></li>`
      )
      .join("");
  });
  // daftar FAQ: render ulang penuh agar tambah/kurang item ikut
  document.querySelectorAll("[data-site-faq]").forEach((box) => {
    const arr = get(s, box.getAttribute("data-site-faq") || "");
    if (!Array.isArray(arr) || arr.length === 0) return;
    box.innerHTML = arr
      .map(
        (it: any, i: number) =>
          `<div class="faq-item rounded-2xl bg-white ring-1 ring-slate-900/10 overflow-hidden transition-shadow hover:shadow-md" style="border-radius:20px">` +
          `<button type="button" class="faq-toggle flex w-full items-center gap-4 px-5 py-4 text-left font-bold hover:text-primary transition-colors" aria-expanded="false">` +
          `<span class="tabular text-xs font-extrabold text-slate-300 select-none" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>` +
          `<span class="flex-1">${escHtml(String(it.q ?? ""))}</span>` +
          `<svg class="faq-chevron h-5 w-5 shrink-0 text-primary" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M5 7.5 10 12.5 15 7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>` +
          `</button><div class="faq-answer"><div><p class="px-5 pb-5 text-[15px] text-slate-600 leading-relaxed">${escHtml(String(it.a ?? ""))}</p></div></div></div>`
      )
      .join("");
  });
  // kolase hero: bagi rata ke 3 kolom, tiap kolom digandakan untuk loop mulus
  document.querySelectorAll("[data-site-collage]").forEach((track) => {
    const all = get(s, "hero_images.images");
    const list = Array.isArray(all) && all.length > 0 ? all : get(s, "hero_images");
    const wrap = track.closest("[data-collage-wrap]") as HTMLElement | null;
    if (!Array.isArray(list) || list.length === 0) {
      // Admin belum mengisi kolase: sembunyikan, jangan tampilkan gambar contoh.
      wrap?.setAttribute("hidden", "");
      return;
    }
    wrap?.removeAttribute("hidden");
    const col = Number(track.getAttribute("data-site-collage") || "0");
    const per = Math.ceil(list.length / 3);
    const slice = list.slice(col * per, col * per + per);
    if (slice.length === 0) return;
    const imgs = slice.concat(slice);
    track.innerHTML = imgs
      .map(
        (src) =>
          `<img src="${escHtml(String(src))}" alt="" width="400" height="350" loading="lazy" decoding="async" class="w-full rounded-2xl object-cover ring-1 ring-slate-900/10" style="border-radius:16px" />`
      )
      .join("");
  });
  // Logo adaptif: rasio gambar menentukan apakah nama brand perlu ditulis.
  // < 1.5 (ikon 1:1) -> teks tampil; >= 1.5 (lockup horizontal, nama sudah
  // ada di dalam gambar) -> teks disembunyikan dan logo diberi lebar.
  const LOCKUP_MIN_RATIO = 1.5;
  const logo = get(s, "media.logo_url");
  if (typeof logo === "string" && isSafeSrc(logo)) {
    document.querySelectorAll<HTMLElement>("[data-site-logo]").forEach((slot) => {
      if (slot.querySelector("img")) return;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        // SVG tanpa width/height intrinsik melaporkan 0: anggap ikon, teks tetap.
        const lockup = w > 0 && h > 0 && w / h >= LOCKUP_MIN_RATIO;
        const brand = slot.parentElement?.querySelector<HTMLElement>("[data-site-brand]");
        if (lockup) {
          slot.className = "flex items-center";
          img.className = "h-8 w-auto max-w-[160px] object-contain";
          img.alt = "BrandingPulse";
        } else {
          // Tanpa chip biru: logo unggahan biasanya berwarna primary, sehingga
          // lingkaran bg-primary membuat mark menyatu dan tak terlihat.
          slot.className = "grid h-8 w-8 place-items-center";
          img.className = "h-8 w-8 object-contain";
          img.alt = ""; // nama brand sudah dibacakan oleh teks di sebelahnya
        }
        if (brand) brand.style.display = lockup ? "none" : "";
        slot.replaceChildren(img);
      };
      // Gagal muat = biarkan logo default + teks tetap tampil.
      img.src = logo;
    });
  }
}

if (typeof document !== "undefined") {
  const boot = () => {
    loadSite().then(applySite).catch(() => {});
  };
  // Modul Astro bisa dieksekusi setelah DOMContentLoaded terlewat —
  // cek readyState agar loader tetap jalan.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
}
