package router

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5/pgxpool"
	"brandingpulse/backend/internal/config"
	handlers "brandingpulse/backend/internal/handlers"
	mw "brandingpulse/backend/internal/middleware"
)

func New(pool *pgxpool.Pool, cfg *config.Config) http.Handler {
	r := chi.NewRouter()
	// Jangan pasang middleware.RealIP secara global: RealIP menimpa r.RemoteAddr
	// dari header True-Client-IP/X-Real-IP/X-Forwarded-For tanpa verifikasi proxy,
	// yang memungkinkan bypass rate limit. IP klien dibaca aman di middleware.RateLimit.
	r.Use(middleware.Logger, middleware.Recoverer)
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("X-Frame-Options", "DENY")
			w.Header().Set("Referrer-Policy", "no-referrer")
			next.ServeHTTP(w, r)
		})
	})
	origins := append([]string{}, cfg.AllowedOrigins...)
	seen := map[string]bool{}
	for _, o := range origins {
		seen[o] = true
	}
	if cfg.FrontendURL != "" && !seen[cfg.FrontendURL] {
		origins = append(origins, cfg.FrontendURL)
	}
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   origins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-Requested-With"},
		AllowCredentials: false,
		MaxAge:           300,
	}))

	r.Get("/api/v1/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if pool != nil {
			ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
			defer cancel()
			if err := pool.Ping(ctx); err != nil {
				w.WriteHeader(http.StatusServiceUnavailable)
				_, _ = w.Write([]byte(`{"error":"database unavailable"}`))
				return
			}
		}
		_, _ = w.Write([]byte(`{"data":{"ok":true}}`))
	})

	// Serve uploaded files (M1, H1): hanya ekstensi gambar + header anti-XSS.
	// nginx juga menyajikan /uploads langsung — header yang sama dipasang di nginx.
	uploads := http.StripPrefix("/uploads/", http.FileServer(http.Dir(cfg.UploadDir)))
	r.Handle("/uploads/*", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		lower := strings.ToLower(r.URL.Path)
		okExt := strings.HasSuffix(lower, ".webp") || strings.HasSuffix(lower, ".svg") ||
			strings.HasSuffix(lower, ".png") || strings.HasSuffix(lower, ".jpg") ||
			strings.HasSuffix(lower, ".jpeg") || strings.HasSuffix(lower, ".gif") ||
			strings.HasSuffix(lower, ".avif")
		if !okExt {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
		w.Header().Set("Referrer-Policy", "no-referrer")
		uploads.ServeHTTP(w, r)
	}))

	r.Route("/api/v1", func(r chi.Router) {
		// Public orders
		r.With(mw.RateLimitOrders).Post("/orders", handlers.CreateOrder(pool, cfg))
		r.Get("/orders/{id}/status", handlers.GetOrderStatus(pool))

		// Public content
		r.Get("/portfolio", handlers.ListPortfolio(pool))
		r.Get("/portfolio/{id}", handlers.GetPortfolio(pool))
		r.Get("/case-studies", handlers.ListCaseStudies(pool))
		r.Get("/case-studies/{slug}", handlers.GetCaseStudy(pool))
		r.Get("/blog", handlers.ListBlogPosts(pool))
		r.Get("/blog/{slug}", handlers.GetBlogPost(pool))
		r.Get("/testimonials", handlers.ListTestimonials(pool))
		r.Get("/client-logos", handlers.ListClientLogos(pool))
		r.Get("/categories", handlers.ListCategories(pool))
		r.Get("/settings", handlers.GetPublicSettings(pool))

		// Auth (rate limited)
		r.With(mw.RateLimitLogin).Post("/auth/login", handlers.Login(pool, cfg))

		// Agent AI "BrandingPulse PM": token khusus, baca order + tulis laporan saja
		agentCtl := handlers.NewAgentControl(pool, cfg)
		r.Route("/agent", func(r chi.Router) {
			r.Use(mw.RateLimitAgent, mw.AgentAuth(cfg.AgentAPIToken), agentCtl.Gate)
			r.Get("/summary", handlers.AgentSummary(pool))
			r.Get("/orders", handlers.AgentOrders(pool))
			r.Get("/inbox", handlers.AgentInbox())
			r.Post("/reports", handlers.AgentCreateReport(pool))
		})

		// Admin (JWT protected)
		r.Group(func(r chi.Router) {
			r.Use(mw.JWTAuth(cfg.JWTSecret))
			r.Get("/admin/dashboard", handlers.GetDashboardStats(pool))
			// Orders
			r.Post("/admin/orders", handlers.AdminCreateOrder(pool))
			r.Get("/admin/orders-summary", handlers.OrdersSummary(pool))
			r.Get("/admin/orders", handlers.AdminListOrders(pool))
			r.Put("/admin/orders/{id}", handlers.AdminUpdateOrder(pool))
			r.Delete("/admin/orders/{id}", handlers.AdminDeleteOrder(pool))
			// Portfolio
			r.Get("/admin/portfolio", handlers.AdminListPortfolio(pool))
			r.Post("/admin/portfolio", handlers.AdminCreatePortfolio(pool))
			r.Put("/admin/portfolio/{id}", handlers.AdminUpdatePortfolio(pool))
			r.Delete("/admin/portfolio/{id}", handlers.AdminDeletePortfolio(pool))
			// Case studies
			r.Get("/admin/case-studies", handlers.AdminListCaseStudies(pool))
			r.Post("/admin/case-studies", handlers.AdminCreateCaseStudy(pool))
			r.Put("/admin/case-studies/{id}", handlers.AdminUpdateCaseStudy(pool))
			r.Delete("/admin/case-studies/{id}", handlers.AdminDeleteCaseStudy(pool))
			// Blog
			r.Get("/admin/blog", handlers.AdminListBlogPosts(pool))
			r.Post("/admin/blog", handlers.AdminCreateBlogPost(pool))
			r.Put("/admin/blog/{id}", handlers.AdminUpdateBlogPost(pool))
			r.Delete("/admin/blog/{id}", handlers.AdminDeleteBlogPost(pool))
			// Testimonials
			r.Get("/admin/testimonials", handlers.AdminListTestimonials(pool))
			r.Post("/admin/testimonials", handlers.AdminCreateTestimonial(pool))
			r.Put("/admin/testimonials/{id}", handlers.AdminUpdateTestimonial(pool))
			r.Delete("/admin/testimonials/{id}", handlers.AdminDeleteTestimonial(pool))
			// Clients
			r.Get("/admin/clients", handlers.ListClientLogos(pool))
			r.Post("/admin/clients", handlers.AdminCreateClient(pool))
			r.Put("/admin/clients/{id}", handlers.AdminUpdateClient(pool))
			r.Delete("/admin/clients/{id}", handlers.AdminDeleteClient(pool))
			// Categories
			r.Get("/admin/categories", handlers.ListCategories(pool))
			r.Post("/admin/categories", handlers.AdminCreateCategory(pool))
			r.Put("/admin/categories/{id}", handlers.AdminUpdateCategory(pool))
			r.Delete("/admin/categories/{id}", handlers.AdminDeleteCategory(pool))
			// Upload + settings
			r.Post("/admin/upload", handlers.UploadFile(cfg))
			r.With(mw.RateLimitLogin).Post("/admin/change-password", handlers.ChangePassword(pool, cfg))
			r.Get("/admin/settings", handlers.GetSettings(pool))
			// Laporan agent AI
			r.Get("/admin/agent/reports", handlers.AdminListAgentReports(pool))
			r.Put("/admin/agent/drafts/{id}", handlers.AdminUpdateAgentDraft(pool))
			r.Get("/admin/agent/status", agentCtl.GetStatus())
			r.Put("/admin/agent/status", agentCtl.SetStatus())
			r.Get("/admin/agent/history", agentCtl.History())
			r.Put("/admin/settings/{key}", handlers.UpdateSetting(pool))
		})
	})
	return r
}
