package handlers

import (
	"encoding/json"
	"net/http"
	"os"
	"regexp"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"brandingpulse/backend/internal/config"
	mw "brandingpulse/backend/internal/middleware"
)

var gaIDRe = regexp.MustCompile(`^(G|UA|AW|DC)-[A-Za-z0-9-]+$`)

// GetSettings returns all site_settings (admin).
func GetSettings(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// no-store: nilai sering berubah dari admin, jangan di-cache browser/CDN
		w.Header().Set("Cache-Control", "no-store")
		rows, err := pool.Query(r.Context(), `SELECT key, value, updated_at FROM site_settings`)
		if err != nil {
			fail(w, http.StatusInternalServerError, "query failed")
			return
		}
		defer rows.Close()
		out := map[string]any{}
		for rows.Next() {
			var k string
			var v []byte
			var ua tsString
			if err := rows.Scan(&k, &v, &ua); err != nil {
				fail(w, http.StatusInternalServerError, "scan failed")
				return
			}
			var decoded any
			if json.Unmarshal(v, &decoded) == nil {
				out[k] = decoded
			} else {
				out[k] = string(v)
			}
		}
		if out == nil {
			out = map[string]any{}
		}
		ok(w, out)
	}
}

// publicSettingsAllowlist: hanya key ini yang boleh dibaca publik (C2).
// Key baru TIDAK otomatis publik — daftarkan eksplisit bila memang konten marketing.
var publicSettingsAllowlist = map[string]bool{
	"sections": true, "hero_images": true, "media": true, "pages": true,
	"pricing": true, "hero": true, "footer": true, "testimonials": true,
	"clients": true, "order": true, "contact": true, "about": true,
	"legal": true, "identity": true, "seo": true, "nav": true,
	"faqs": true, "how_steps": true,
}

// GetPublicSettings returns allowlisted site_settings for public consumption.
func GetPublicSettings(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		rows, err := pool.Query(r.Context(), `SELECT key, value FROM site_settings`)
		if err != nil {
			failErr(w, r, http.StatusInternalServerError, "query failed", err)
			return
		}
		defer rows.Close()
		out := map[string]any{}
		for rows.Next() {
			var k string
			var v []byte
			if err := rows.Scan(&k, &v); err != nil {
				continue
			}
			if !publicSettingsAllowlist[k] {
				continue
			}
			var decoded any
			if json.Unmarshal(v, &decoded) == nil {
				out[k] = decoded
			} else {
				out[k] = string(v)
			}
		}
		if out == nil {
			out = map[string]any{}
		}
		ok(w, out)
	}
}

// UpdateSetting upserts a single site_settings key.
func UpdateSetting(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		key := chi.URLParam(r, "key")
		if key == "" {
			fail(w, http.StatusBadRequest, "key is required")
			return
		}
		var v any
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
		if err := json.NewDecoder(r.Body).Decode(&v); err != nil {
			fail(w, http.StatusBadRequest, "invalid JSON body")
			return
		}
		// Envelope opsional: {"value": X} atau {"replace": true, "value": X}.
		replace := false
		if m, isMap := v.(map[string]any); isMap {
			inner, hasValue := m["value"]
			r, hasReplace := m["replace"].(bool)
			if hasValue && (len(m) == 1 || (len(m) == 2 && hasReplace)) {
				replace = r
				v = inner
			}
		}
		// Validasi seo.ga_id agar tidak menyisipkan JS berbahaya ke layout publik.
		if key == "seo" {
			if m, ok := v.(map[string]any); ok {
				if rawGA, exists := m["ga_id"]; exists {
					ga := strings.TrimSpace(strVal(rawGA))
					if ga != "" && !gaIDRe.MatchString(ga) {
						fail(w, http.StatusBadRequest, "invalid ga_id format (expected e.g. G-XXXXXXXXXX)")
						return
					}
					m["ga_id"] = ga
				}
			}
		}
		// Array tidak pernah di-merge: jsonb `||` menggabungkan array sehingga
		// setiap save menambah duplikat. Array selalu menimpa penuh.
		if _, isArray := v.([]any); isArray {
			replace = true
		}
		raw, err := json.Marshal(v)
		if err != nil {
			fail(w, http.StatusBadRequest, "invalid value")
			return
		}
		// H3: objek digabung (jsonb ||) agar update satu field tak menghapus
		// field lain. Array dan {"replace":true} menimpa penuh.
		var execErr error
		if replace {
			_, execErr = pool.Exec(r.Context(), `INSERT INTO site_settings (key, value, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=NOW()`, key, string(raw))
		} else {
			_, execErr = pool.Exec(r.Context(), `INSERT INTO site_settings (key, value, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (key) DO UPDATE SET value = COALESCE(site_settings.value, '{}'::jsonb) || EXCLUDED.value, updated_at=NOW()`, key, string(raw))
		}
		if execErr != nil {
			failErr(w, r, http.StatusInternalServerError, "update failed", execErr)
			return
		}
		ok(w, map[string]any{"key": key, "value": v})
	}
}

// ChangePassword mengganti password admin yang sedang login (bcrypt cost 12).
// Memverifikasi current_password terhadap hash di DB atau ADMIN_PASSWORD_HASH.
func ChangePassword(pool *pgxpool.Pool, cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			CurrentPassword string `json:"current_password"`
			Password        string `json:"password"`
		}
		if !decodeJSON(w, r, &body) {
			return
		}
		if body.CurrentPassword == "" {
			fail(w, http.StatusBadRequest, "current_password is required")
			return
		}
		// bcrypt membatasi panjang input 72 byte
		if len(body.Password) < 8 || len(body.Password) > 72 {
			fail(w, http.StatusBadRequest, "password must be 8-72 characters")
			return
		}
		email := mw.EmailFromContext(r.Context())
		if email == "" {
			fail(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		ctx := r.Context()
		_, currentHash, _, _, found := findUser(ctx, pool, email)
		if !found && email == cfg.AdminEmail {
			currentHash = cfg.AdminPasswordHash
			if currentHash == "" {
				currentHash = os.Getenv("ADMIN_PASSWORD_HASH")
			}
			found = currentHash != ""
		}
		if !found || bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(body.CurrentPassword)) != nil {
			fail(w, http.StatusUnauthorized, "current password is incorrect")
			return
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(body.Password), 12)
		if err != nil {
			fail(w, http.StatusInternalServerError, "failed to hash password")
			return
		}
		if _, err := pool.Exec(ctx, `INSERT INTO users (email, password, name, role) VALUES ($1,$2,'Admin','admin') ON CONFLICT (email) DO UPDATE SET password=EXCLUDED.password`, email, string(hash)); err != nil {
			failErr(w, r, http.StatusInternalServerError, "update failed", err)
			return
		}
		ok(w, map[string]any{"updated": true})
	}
}

func strVal(v any) string {
	s, _ := v.(string)
	return s
}
