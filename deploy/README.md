# Deploy native (Ubuntu 24, tanpa Docker)

## 0. DNS (sekali)
- `brandingpulse.co` → A ke IP VPS, Proxied
- `dev` → CNAME ke `brandingpulse.co`, Proxied
- `www` → CNAME ke `brandingpulse.co`, Proxied

## 1. Provisioning VPS kosong (sekali, sebagai root)
```bash
DB_PASSWORD=$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 32) bash deploy/provision.sh
# PENTING: hanya huruf-angka (karakter seperti / + = merusak URL koneksi DB)
```

## 2. File env di server (sekali per env, sebagai root)
```bash
cp deploy/env-prod.example /opt/brandingpulse/.env
cp deploy/env-dev.example /opt/brandingpulse-dev/.env
nano /opt/brandingpulse/.env       # isi JWT_SECRET, DB_PASSWORD, ADMIN_PASSWORD_HASH
nano /opt/brandingpulse-dev/.env   # bedakan secret dev vs prod!
chmod 600 /opt/brandingpulse/.env /opt/brandingpulse-dev/.env
chown brandingpulse:brandingpulse /opt/brandingpulse/.env /opt/brandingpulse-dev/.env
```

## 3. Service + vhost (sekali, sebagai root)
```bash
cp deploy/brandingpulse-api.service deploy/brandingpulse-dev.service /etc/systemd/system/
systemctl daemon-reload
cp deploy/nginx-prod.conf /etc/nginx/sites-available/brandingpulse.co
cp deploy/nginx-dev.conf /etc/nginx/sites-available/dev.brandingpulse.co
ln -s /etc/nginx/sites-available/brandingpulse.co /etc/nginx/sites-enabled/
ln -s /etc/nginx/sites-available/dev.brandingpulse.co /etc/nginx/sites-enabled/
# IP klien asli dari Cloudflare (agar rate limit + log akurat):
cp deploy/nginx-cloudflare-realip.conf /etc/nginx/conf.d/00-cloudflare-realip.conf
nginx -t && systemctl reload nginx
```

## 4. HTTPS (sekali)
```bash
certbot --nginx -d brandingpulse.co -d www.brandingpulse.co -d dev.brandingpulse.co
# Cloudflare SSL → Full (strict)
```

## 5. Rilis harian (manual via `deploy.sh`; GitHub Actions hanya menjalankan `ci.yml`)
```bash
SERVER=root@IP_VPS ./deploy/deploy.sh dev                 # penuh
SERVER=root@IP_VPS ./deploy/deploy.sh dev --only=api       # backend saja
SERVER=root@IP_VPS ./deploy/deploy.sh dev --only=web       # landing+admin saja
SERVER=root@IP_VPS ./deploy/deploy.sh dev --skip-db        # tanpa migrasi+seed
```
Fitur otomatis di `deploy/deploy.sh`:
- Build backend/landing/admin paralel + satu koneksi SSH (`ControlMaster`), dengan `.env` lokal dikecualikan dari arsip upload.
- Backup `pg_dump` otomatis ke `$BASE/backups/` sebelum migrasi (menyimpan 7 backup terbaru).
- Retensi rilis otomatis di `$BASE/releases/` (menyimpan 5 rilis terbaru).
- Verifikasi `/api/v1/health` wajib mengembalikan `"ok":true` (deploy gagal jika health check gagal), dan `--rollback` memvalidasi folder rilis sebelum memindahkan symlink.
- `nginx-prod.conf` menyertakan `client_max_body_size 12m`, redirect kanonikal `www` → apex, header keamanan lengkap pada `/uploads/`, serta cache `immutable` untuk `/_astro/` dan `/admin/assets/`.

Pra-penerbangan migrasi (opsional): set `PREFLIGHT_DB_URL` ke database scratch
superuser lokal, mis. `postgres://postgres@localhost:5432/postgres?sslmode=disable`.
Tanpa variabel itu langkah tersebut dilewati.

Opsional: purge cache Cloudflare otomatis — isi `~/.brandingpulse-deploy`:
```bash
CF_API_TOKEN=token_dengan_izin_Cache_Purge
CF_ZONE_ID=id_zone_brandingpulse_co
```
```bash
SERVER=root@IP_VPS ./deploy/deploy.sh dev              # ujung main -> dev
git tag v1.0.4 && git push origin v1.0.4
SERVER=root@IP_VPS ./deploy/deploy.sh prod v1.0.4       # tag -> prod
SERVER=root@IP_VPS ./deploy/deploy.sh prod --rollback 20250101-120000
```

## 6. Ganti password admin (wajib setelah install)
```bash
HASH=$(htpasswd -bnBC 12 "" 'PASSWORD_BARU' | tr -d ':\n')
# simpan ke /opt/brandingpulse/.env sebagai ADMIN_PASSWORD_HASH, lalu:
sudo -u postgres psql -d brandingpulse -c "UPDATE users SET password='$HASH' WHERE email='admin@brandingpulse.co';"
systemctl restart brandingpulse-api
```
