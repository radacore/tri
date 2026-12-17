# Versi agency (desain lama)

Halaman utama lama disimpan di sini agar bisa dipakai lagi kapan saja.
Folder ini berada di luar `src/pages/`, jadi tidak ikut tampil di website.

Komponen yang dipakai (Navbar, Hero, PricingTable, dst.) tetap ada di
`src/components/`. Snapshot lengkap website lama juga ada di tag git
`agency-design`.

## Kembali ke versi agency

```bash
cd frontend
git mv src/pages/index.astro src/archive/studio/index.astro
git mv src/archive/agency/index.astro src/pages/index.astro
sed -i '' "s#from '../../#from '../#g" src/pages/index.astro
npm run build
```

Lalu deploy seperti biasa (lihat `deploy/README.md`).
