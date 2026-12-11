package middleware

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func TestJWTAuth(t *testing.T) {
	secret := "super-secret-key-at-least-32-chars-long!!"
	mw := JWTAuth(secret)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(EmailFromContext(r.Context())))
	}))

	// Missing token -> JSON 401
	rec := httptest.NewRecorder()
	mw.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/admin", nil))
	if rec.Code != http.StatusUnauthorized || !strings.Contains(rec.Body.String(), `"error"`) {
		t.Fatalf("expected JSON 401, got %d %s", rec.Code, rec.Body.String())
	}

	// Non-admin role rejected
	nonAdmin, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub":   "u1",
		"email": "user@example.com",
		"role":  "viewer",
		"exp":   time.Now().Add(time.Hour).Unix(),
	}).SignedString([]byte(secret))
	req := httptest.NewRequest(http.MethodGet, "/admin", nil)
	req.Header.Set("Authorization", "Bearer "+nonAdmin)
	rec = httptest.NewRecorder()
	mw.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for non-admin role, got %d", rec.Code)
	}

	// Missing exp rejected
	noExp, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub":   "u1",
		"email": "admin@example.com",
		"role":  "admin",
	}).SignedString([]byte(secret))
	req = httptest.NewRequest(http.MethodGet, "/admin", nil)
	req.Header.Set("Authorization", "Bearer "+noExp)
	rec = httptest.NewRecorder()
	mw.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when exp missing, got %d", rec.Code)
	}

	// Valid admin token succeeds
	validTok, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub":   "u1",
		"email": "admin@example.com",
		"role":  "admin",
		"exp":   time.Now().Add(time.Hour).Unix(),
	}).SignedString([]byte(secret))
	req = httptest.NewRequest(http.MethodGet, "/admin", nil)
	req.Header.Set("Authorization", "Bearer "+validTok)
	rec = httptest.NewRecorder()
	mw.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || rec.Body.String() != "admin@example.com" {
		t.Fatalf("expected 200 with email, got %d %q", rec.Code, rec.Body.String())
	}
}

func TestClientIPTrustProxy(t *testing.T) {
	t.Setenv("TRUST_PROXY_HEADERS", "0")
	req := httptest.NewRequest(http.MethodPost, "/login", nil)
	req.RemoteAddr = "203.0.113.10:12345"
	req.Header.Set("X-Forwarded-For", "198.51.100.99")
	req.Header.Set("True-Client-IP", "198.51.100.88")
	if got := clientIP(req); got != "203.0.113.10" {
		t.Fatalf("expected RemoteAddr when TRUST_PROXY_HEADERS=0, got %s", got)
	}

	t.Setenv("TRUST_PROXY_HEADERS", "1")
	req2 := httptest.NewRequest(http.MethodPost, "/login", nil)
	req2.RemoteAddr = "127.0.0.1:4444"
	// Even if client spoofed leftmost IP, rightmost is proxy-appended IP
	req2.Header.Set("X-Forwarded-For", "1.2.3.4, 198.51.100.77")
	if got := clientIP(req2); got != "198.51.100.77" {
		t.Fatalf("expected rightmost XFF IP, got %s", got)
	}
}
