package handlers

// Endpoint untuk agent AI "BrandingPulse PM" (Claude Managed Agents).
//
// Prinsip keamanan:
//   - Agent memakai token sendiri (AGENT_API_TOKEN), bukan JWT admin.
//   - Data order hanya bisa DIBACA. Satu-satunya tulisan yang diizinkan adalah
//     laporan + draf balasan, yang hanya tampil di dashboard admin dan tidak
//     pernah dikirim otomatis ke siapa pun.
//   - Field sensitif yang tidak dibutuhkan agent (telepon, bukti bayar, sesi
//     Stripe) tidak ikut dikirim.

import (
	"encoding/json"
	"net/http"
	"net/mail"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const conceptWindow = 48 * time.Hour

// AgentOrders: order aktif + order yang berubah dalam 14 hari terakhir.
func AgentOrders(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		rows, err := pool.Query(r.Context(), `
			SELECT id::text, customer_name, customer_email, package_tier, COALESCE(status,''), stage,
			       brief, amount, COALESCE(currency,'USD'), paid_at, notes, created_at, updated_at
			FROM orders
			WHERE COALESCE(status,'') NOT IN ('delivered','cancelled','refunded')
			   OR updated_at >= NOW() - INTERVAL '14 days'
			ORDER BY created_at DESC
			LIMIT 100`)
		if err != nil {
			failErr(w, r, http.StatusInternalServerError, "query failed", err)
			return
		}
		defer rows.Close()
		now := time.Now()
		out := []map[string]any{}
		for rows.Next() {
			var id, name, email, tier, status, stage, cur string
			var brief []byte
			var amount int
			var paidAt *time.Time
			var notes *string
			var createdAt, updatedAt time.Time
			if err := rows.Scan(&id, &name, &email, &tier, &status, &stage, &brief, &amount, &cur, &paidAt, &notes, &createdAt, &updatedAt); err != nil {
				failErr(w, r, http.StatusInternalServerError, "scan failed", err)
				return
			}
			o := map[string]any{
				"id": id, "customer_name": name, "customer_email": email, "package_tier": tier,
				"status": status, "stage": stage, "amount_cents": amount, "currency": cur,
				"paid_at": paidAt, "admin_notes": notes, "created_at": createdAt, "updated_at": updatedAt,
				"hours_since_created": int(now.Sub(createdAt).Hours()),
			}
			if len(brief) > 0 {
				o["brief"] = json.RawMessage(brief)
			}
			// Janji 48 jam: konsep pertama jatuh tempo 48 jam setelah pembayaran.
			if paidAt != nil && (stage == "brief" || stage == "concepts") {
				due := paidAt.Add(conceptWindow)
				o["concepts_due_at"] = due
				o["concepts_hours_left"] = int(due.Sub(now).Hours())
			}
			out = append(out, o)
		}
		ok(w, map[string]any{"generated_at": now, "orders": out})
	}
}

// AgentSummary: angka ringkas untuk laporan harian.
func AgentSummary(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		count := func(q string) int64 {
			var n int64
			_ = pool.QueryRow(ctx, q).Scan(&n)
			return n
		}
		group := func(col string) map[string]int64 {
			m := map[string]int64{}
			rows, err := pool.Query(ctx, `SELECT COALESCE(`+col+`,''), COUNT(*) FROM orders GROUP BY 1`)
			if err != nil {
				return m
			}
			defer rows.Close()
			for rows.Next() {
				var k string
				var n int64
				if rows.Scan(&k, &n) == nil {
					m[k] = n
				}
			}
			return m
		}
		var rev7 int64
		_ = pool.QueryRow(ctx, `SELECT COALESCE(SUM(amount),0) FROM orders WHERE paid_at >= NOW() - INTERVAL '7 days'`).Scan(&rev7)
		ok(w, map[string]any{
			"generated_at":            time.Now(),
			"new_orders_24h":          count(`SELECT COUNT(*) FROM orders WHERE created_at >= NOW() - INTERVAL '24 hours'`),
			"unpaid_older_than_24h":   count(`SELECT COUNT(*) FROM orders WHERE paid_at IS NULL AND COALESCE(status,'') = 'pending' AND created_at < NOW() - INTERVAL '24 hours'`),
			"concepts_overdue":        count(`SELECT COUNT(*) FROM orders WHERE paid_at IS NOT NULL AND stage IN ('brief','concepts') AND paid_at + INTERVAL '48 hours' < NOW()`),
			"concepts_due_within_12h": count(`SELECT COUNT(*) FROM orders WHERE paid_at IS NOT NULL AND stage IN ('brief','concepts') AND paid_at + INTERVAL '48 hours' BETWEEN NOW() AND NOW() + INTERVAL '12 hours'`),
			"revenue_cents_7d":        rev7,
			"by_status":               group("status"),
			"by_stage":                group("stage"),
		})
	}
}

// AgentInbox: email bisnis belum disambungkan; agent diberi tahu dengan jelas.
func AgentInbox() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ok(w, map[string]any{
			"enabled":  false,
			"messages": []any{},
			"note":     "Business email is not connected yet. Base the report on order data only.",
		})
	}
}

type agentHighlight struct {
	Level   string `json:"level"`
	Text    string `json:"text"`
	OrderID string `json:"order_id,omitempty"`
}

type agentDraft struct {
	OrderID string `json:"order_id,omitempty"`
	ToEmail string `json:"to_email,omitempty"`
	Subject string `json:"subject"`
	Body    string `json:"body"`
	Reason  string `json:"reason,omitempty"`
}

type agentReportIn struct {
	Title      string           `json:"title"`
	Summary    string           `json:"summary"`
	Highlights []agentHighlight `json:"highlights"`
	Drafts     []agentDraft     `json:"drafts"`
	SessionID  string           `json:"session_id,omitempty"`
}

func validLen(s string, min, max int) bool {
	n := len([]rune(strings.TrimSpace(s)))
	return n >= min && n <= max
}

func validUUIDOrEmpty(s string) bool {
	if s == "" {
		return true
	}
	if len(s) != 36 {
		return false
	}
	for i, c := range s {
		switch i {
		case 8, 13, 18, 23:
			if c != '-' {
				return false
			}
		default:
			if !strings.ContainsRune("0123456789abcdefABCDEF", c) {
				return false
			}
		}
	}
	return true
}

func (in *agentReportIn) validate() string {
	if !validLen(in.Title, 1, 200) {
		return "title must be 1-200 characters"
	}
	if !validLen(in.Summary, 1, 20000) {
		return "summary must be 1-20000 characters"
	}
	if len(in.SessionID) > 120 {
		return "session_id too long"
	}
	if len(in.Highlights) > 30 {
		return "at most 30 highlights"
	}
	for _, h := range in.Highlights {
		if h.Level != "info" && h.Level != "warn" && h.Level != "urgent" {
			return "highlight level must be info, warn or urgent"
		}
		if !validLen(h.Text, 1, 500) || !validUUIDOrEmpty(h.OrderID) {
			return "invalid highlight"
		}
	}
	if len(in.Drafts) > 20 {
		return "at most 20 drafts"
	}
	for _, d := range in.Drafts {
		if !validLen(d.Subject, 1, 300) || !validLen(d.Body, 1, 8000) || len(d.Reason) > 1000 || !validUUIDOrEmpty(d.OrderID) {
			return "invalid draft"
		}
		if d.ToEmail != "" {
			if a, err := mail.ParseAddress(d.ToEmail); err != nil || a.Address != d.ToEmail || len(d.ToEmail) > 255 {
				return "invalid draft to_email"
			}
		}
	}
	return ""
}

// AgentCreateReport menyimpan laporan + draf. Tidak ada yang dikirim keluar.
func AgentCreateReport(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 512<<10)
		dec := json.NewDecoder(r.Body)
		dec.DisallowUnknownFields()
		var in agentReportIn
		if err := dec.Decode(&in); err != nil {
			fail(w, http.StatusBadRequest, "invalid JSON body")
			return
		}
		if msg := in.validate(); msg != "" {
			fail(w, http.StatusBadRequest, msg)
			return
		}
		ctx := r.Context()
		var recent int64
		_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM agent_reports WHERE created_at >= NOW() - INTERVAL '24 hours'`).Scan(&recent)
		if recent >= 12 {
			fail(w, http.StatusTooManyRequests, "report limit reached for the last 24 hours")
			return
		}
		if in.Highlights == nil {
			in.Highlights = []agentHighlight{}
		}
		hl, _ := json.Marshal(in.Highlights)
		tx, err := pool.Begin(ctx)
		if err != nil {
			failErr(w, r, http.StatusInternalServerError, "db error", err)
			return
		}
		defer tx.Rollback(ctx)
		var reportID int64
		if err := tx.QueryRow(ctx, `INSERT INTO agent_reports (title, summary, highlights, session_id) VALUES ($1,$2,$3,NULLIF($4,'')) RETURNING id`,
			strings.TrimSpace(in.Title), strings.TrimSpace(in.Summary), hl, in.SessionID).Scan(&reportID); err != nil {
			failErr(w, r, http.StatusInternalServerError, "insert failed", err)
			return
		}
		for _, d := range in.Drafts {
			// order_id yang tidak dikenal disimpan sebagai NULL, bukan error.
			if _, err := tx.Exec(ctx, `INSERT INTO agent_drafts (report_id, order_id, to_email, subject, body, reason)
				VALUES ($1, (SELECT id FROM orders WHERE id::text = NULLIF($2,'')), NULLIF($3,''), $4, $5, NULLIF($6,''))`,
				reportID, strings.ToLower(d.OrderID), d.ToEmail, strings.TrimSpace(d.Subject), strings.TrimSpace(d.Body), strings.TrimSpace(d.Reason)); err != nil {
				failErr(w, r, http.StatusInternalServerError, "insert draft failed", err)
				return
			}
		}
		if err := tx.Commit(ctx); err != nil {
			failErr(w, r, http.StatusInternalServerError, "commit failed", err)
			return
		}
		created(w, map[string]any{"report_id": reportID, "drafts": len(in.Drafts)})
	}
}

// AdminListAgentReports: laporan terbaru beserta drafnya, untuk dashboard admin.
func AdminListAgentReports(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
		if limit <= 0 || limit > 50 {
			limit = 10
		}
		ctx := r.Context()
		// ?id=N mengambil satu laporan tertentu (dari panel riwayat).
		q := `SELECT id, title, summary, highlights, COALESCE(session_id,''), created_at FROM agent_reports ORDER BY created_at DESC LIMIT $1`
		arg := any(limit)
		if v := r.URL.Query().Get("id"); v != "" {
			id, err := strconv.ParseInt(v, 10, 64)
			if err != nil || id <= 0 {
				fail(w, http.StatusBadRequest, "invalid id")
				return
			}
			q = `SELECT id, title, summary, highlights, COALESCE(session_id,''), created_at FROM agent_reports WHERE id = $1`
			arg = id
		}
		rows, err := pool.Query(ctx, q, arg)
		if err != nil {
			failErr(w, r, http.StatusInternalServerError, "query failed", err)
			return
		}
		reports := []map[string]any{}
		byID := map[int64]map[string]any{}
		ids := []int64{}
		for rows.Next() {
			var id int64
			var title, summary, sess string
			var hl []byte
			var at time.Time
			if err := rows.Scan(&id, &title, &summary, &hl, &sess, &at); err != nil {
				rows.Close()
				failErr(w, r, http.StatusInternalServerError, "scan failed", err)
				return
			}
			rep := map[string]any{"id": id, "title": title, "summary": summary, "highlights": json.RawMessage(hl), "session_id": sess, "created_at": at, "drafts": []map[string]any{}}
			reports = append(reports, rep)
			byID[id] = rep
			ids = append(ids, id)
		}
		rows.Close()
		if len(ids) > 0 {
			drows, err := pool.Query(ctx, `SELECT id, report_id, COALESCE(order_id::text,''), COALESCE(to_email,''), subject, body, COALESCE(reason,''), status, created_at
				FROM agent_drafts WHERE report_id = ANY($1) ORDER BY id`, ids)
			if err == nil {
				defer drows.Close()
				for drows.Next() {
					var id, rid int64
					var oid, to, subj, body, reason, status string
					var at time.Time
					if drows.Scan(&id, &rid, &oid, &to, &subj, &body, &reason, &status, &at) == nil {
						rep := byID[rid]
						rep["drafts"] = append(rep["drafts"].([]map[string]any), map[string]any{
							"id": id, "order_id": oid, "to_email": to, "subject": subj, "body": body, "reason": reason, "status": status, "created_at": at,
						})
					}
				}
			}
		}
		ok(w, reports)
	}
}

// AdminUpdateAgentDraft menandai draf sebagai sudah dipakai / diabaikan.
func AdminUpdateAgentDraft(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
		if err != nil {
			fail(w, http.StatusBadRequest, "invalid id")
			return
		}
		var in struct {
			Status string `json:"status"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&in); err != nil {
			fail(w, http.StatusBadRequest, "invalid JSON body")
			return
		}
		if in.Status != "pending" && in.Status != "used" && in.Status != "dismissed" {
			fail(w, http.StatusBadRequest, "status must be pending, used or dismissed")
			return
		}
		tag, err := pool.Exec(r.Context(), `UPDATE agent_drafts SET status=$1, updated_at=NOW() WHERE id=$2`, in.Status, id)
		if err != nil {
			failErr(w, r, http.StatusInternalServerError, "update failed", err)
			return
		}
		if tag.RowsAffected() == 0 {
			fail(w, http.StatusNotFound, "draft not found")
			return
		}
		ok(w, map[string]any{"id": id, "status": in.Status})
	}
}
