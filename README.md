# BrandingPulse — Jasa Desain Logo & Brand Identity

Monorepo: Astro (public) + React admin (`/admin/`) + Go chi API + PostgreSQL + Nginx. Deploy native ke single VPS (dev + prod).

> Pricing dalam **USD**. Tier: $49 / $149 / $399.

## Struktur

```
./backend   → Go + chi API (:8080 prod, :8081 dev)
./frontend  → Astro public site (static, konten dari API saat build + runtime)
./admin     → React SPA admin (/admin/, code-split per route)
./deploy    → provision, vhost Nginx, unit systemd, skrip rilis
./.github   → GitHub Actions CI (ci.yml)
./referensi → arsip lokal, TIDAK di-commit (lihat .gitignore)
```

## Quickstart (dev lokal)

Prasyarat: Go 1.26+, Node 20+, PostgreSQL 16+.

```bash
# 1. Siapkan database + .env
createdb brandingpulse
cp backend/.env.example backend/.env   # isi JWT_SECRET (>=32 char) + ADMIN_PASSWORD_HASH
cp admin/.env.example admin/.env       # default API http://localhost:8080/api/v1

for f in backend/scripts/migrate_*.sql; do
  psql brandingpulse -v ON_ERROR_STOP=1 -f "$f"
done
psql brandingpulse -v ON_ERROR_STOP=1 -f backend/scripts/seed.sql   # opsional: data contoh dev

# 2. Jalankan (tiga terminal)
cd backend  && go run ./cmd/server        # .env dibaca otomatis (:8080)
cd frontend && PUBLIC_API_URL=http://localhost:8080/api/v1 npm run dev   # :4321
cd admin    && npm run dev                # :5174/admin/
```

Landing memakai `PUBLIC_API_URL` saat build; admin memakai `VITE_API_URL`.
Keduanya default ke `/api/v1` (same-origin di balik Nginx).
Konten demo di frontend default **mati** di produksi; set `PUBLIC_DEMO_CONTENT=1` hanya jika ingin menampilkan data contoh saat dev offline.

## Kontrak API & Keamanan

- Semua respons dibungkus `{ "data": ... }` (list menambah `"meta"`), error `{ "error": "..." }` (termasuk `401 Unauthorized`).
- `GET /api/v1/health` mengecek koneksi PostgreSQL (`200` jika sehat, `503` jika DB down).
- Admin menormalkan envelope + alias field (`package_tier` → `tier`, `amount` → `total_cents`) di satu tempat: `admin/src/api/client.ts`.
- Konten publik dibaca dari `GET /api/v1/settings`, yang hanya mengembalikan key di `publicSettingsAllowlist` (`backend/internal/handlers/settings.go`). Key baru tidak otomatis publik — daftarkan eksplisit.
- Upload (`POST /api/v1/admin/upload`, maks 10 MB di API / 12 MB di Nginx) menerima JPG, PNG, GIF, WebP (dikonversi ke WebP maks 2560px dengan guard dimensi `DecodeConfig`) dan SVG (disanitasi allowlist + disajikan dengan header CSP `sandbox`).
- Ganti password (`POST /api/v1/admin/change-password`) mewajibkan `current_password` dan panjang 8–72 karakter (batas `bcrypt`).

## Testing & CI

```bash
# Backend unit test + build
cd backend && go test -v ./... && go build -o /tmp/brandingpulse-api ./cmd/server

# Admin typecheck + build
cd admin && npx tsc --noEmit && npm run build

# Frontend build
cd frontend && npm run build
```

GitHub Actions menjalankan workflow `.github/workflows/ci.yml` secara otomatis pada setiap push ke `main` dan pull request (menguji `backend`, `admin`, dan `frontend`). Deploy ke VPS dilakukan manual lewat skrip rilis.

## Rilis (lihat deploy/README.md)

```bash
SERVER=user@ip ./deploy/deploy.sh dev            # ujung main -> dev.brandingpulse.co
git tag v1.0.4 && git push origin v1.0.4
SERVER=user@ip ./deploy/deploy.sh prod v1.0.4    # tag -> brandingpulse.co
```

Spesifikasi dan tokens desain diarsipkan di `referensi/` (tidak ikut repo).
