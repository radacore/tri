package middleware

import (
	"crypto/subtle"
	"encoding/json"
	"net/http"
	"strings"
)

// AgentAuth melindungi endpoint /api/v1/agent/* dengan token statis khusus agent AI.
// Token ini terpisah dari JWT admin: tidak bisa login, mengubah, atau menghapus data.
// Bila token tidak dikonfigurasi, semua endpoint agent mengembalikan 404.
func AgentAuth(token string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if token == "" {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusNotFound)
				_ = json.NewEncoder(w).Encode(map[string]string{"error": "not found"})
				return
			}
			h := r.Header.Get("Authorization")
			got := strings.TrimPrefix(h, "Bearer ")
			if got == h || subtle.ConstantTimeCompare([]byte(got), []byte(token)) != 1 {
				writeUnauthorized(w)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// RateLimitAgent membatasi agent ke 30 request/menit per IP.
var RateLimitAgent = rateLimit(30, 30)
