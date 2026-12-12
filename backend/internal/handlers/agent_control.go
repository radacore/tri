package handlers

// Saklar aktif/nonaktif agent AI "BrandingPulse PM".
//
// Dua lapis:
//  1. Flag di database (selalu ada). Saat nonaktif, semua endpoint /api/v1/agent
//     menolak dengan 423, jadi agent tidak bisa membaca data atau menulis laporan.
//  2. Opsional: bila ANTHROPIC_API_KEY + AGENT_DEPLOYMENT_ID diisi, jadwal deployment
//     di Claude Managed Agents juga dijeda/dilanjutkan, sehingga tidak ada run
//     (dan tidak ada biaya) selama agent nonaktif.

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	anthropic "github.com/anthropics/anthropic-sdk-go/v2"
	"github.com/anthropics/anthropic-sdk-go/v2/option"
	"github.com/jackc/pgx/v5/pgxpool"

	"brandingpulse/backend/internal/config"
	mw "brandingpulse/backend/internal/middleware"
)

// AgentControl menyimpan klien Anthropic (bila dikonfigurasi) untuk saklar agent.
type AgentControl struct {
	pool         *pgxpool.Pool
	deploymentID string
	client       *anthropic.Client
	mu           sync.Mutex // satu perubahan status dalam satu waktu
}

func NewAgentControl(pool *pgxpool.Pool, cfg *config.Config) *AgentControl {
	c := &AgentControl{pool: pool}
	if cfg.AnthropicAPIKey != "" && cfg.AgentDeploymentID != "" {
		cl := anthropic.NewClient(option.WithAPIKey(cfg.AnthropicAPIKey))
		c.client = &cl
		c.deploymentID = cfg.AgentDeploymentID
	}
	return c
}

func (c *AgentControl) enabled(ctx context.Context) (bool, error) {
	var on bool
	err := c.pool.QueryRow(ctx, `SELECT enabled FROM agent_state WHERE id = 1`).Scan(&on)
	return on, err
}

// Gate menolak permintaan agent saat agent dinonaktifkan pemilik.
// Bila status tidak bisa dibaca, permintaan juga ditolak (gagal = tertutup).
func (c *AgentControl) Gate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		on, err := c.enabled(r.Context())
		if err != nil {
			failErr(w, r, http.StatusServiceUnavailable, "agent status unavailable", err)
			return
		}
		if !on {
			fail(w, http.StatusLocked, "agent is disabled by the owner; end this run without a report")
			return
		}
		next.ServeHTTP(w, r)
	})
}

type deploymentView struct {
	Connected   bool       `json:"connected"`
	Status      string     `json:"status,omitempty"`
	PausedBy    string     `json:"paused_by,omitempty"` // manual | error
	PausedError string     `json:"paused_error,omitempty"`
	Scheduled   bool       `json:"scheduled"`
	NextRunAt   *time.Time `json:"next_run_at,omitempty"`
	LastRunAt   *time.Time `json:"last_run_at,omitempty"`
	Error       string     `json:"error,omitempty"`
}

func viewOf(d *anthropic.BetaManagedAgentsDeployment) deploymentView {
	v := deploymentView{Connected: true, Status: string(d.Status), PausedBy: d.PausedReason.Type}
	if d.PausedReason.Type == "error" {
		v.PausedError = d.PausedReason.Error.Type
	}
	if d.Schedule.JSON.Expression.Valid() {
		v.Scheduled = true
	}
	if len(d.Schedule.UpcomingRunsAt) > 0 {
		t := d.Schedule.UpcomingRunsAt[0]
		v.NextRunAt = &t
	}
	if !d.Schedule.LastRunAt.IsZero() {
		t := d.Schedule.LastRunAt
		v.LastRunAt = &t
	}
	return v
}

func (c *AgentControl) deployment(ctx context.Context) deploymentView {
	if c.client == nil {
		return deploymentView{Connected: false}
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	d, err := c.client.Beta.Deployments.Get(ctx, c.deploymentID, anthropic.BetaDeploymentGetParams{})
	if err != nil {
		log.Printf("agent: get deployment: %v", err)
		return deploymentView{Connected: true, Error: "could not reach Claude to read the schedule"}
	}
	return viewOf(d)
}

func (c *AgentControl) statusPayload(ctx context.Context) (map[string]any, error) {
	var on bool
	var by *string
	var at time.Time
	if err := c.pool.QueryRow(ctx, `SELECT enabled, updated_by, updated_at FROM agent_state WHERE id = 1`).Scan(&on, &by, &at); err != nil {
		return nil, err
	}
	return map[string]any{
		"enabled":    on,
		"updated_by": strp(by),
		"updated_at": at,
		"deployment": c.deployment(ctx),
	}, nil
}

// GetStatus: GET /admin/agent/status
func (c *AgentControl) GetStatus() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		p, err := c.statusPayload(r.Context())
		if err != nil {
			failErr(w, r, http.StatusInternalServerError, "query failed", err)
			return
		}
		ok(w, p)
	}
}

// SetStatus: PUT /admin/agent/status {"enabled": bool}
//
// Urutan dibuat aman: saat menonaktifkan, flag database dimatikan dulu (agent
// langsung terkunci) baru jadwal dijeda. Saat mengaktifkan, jadwal dilanjutkan
// dulu; bila gagal, flag tetap mati.
func (c *AgentControl) SetStatus() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Enabled *bool `json:"enabled"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&in); err != nil || in.Enabled == nil {
			fail(w, http.StatusBadRequest, `body must be {"enabled": true|false}`)
			return
		}
		c.mu.Lock()
		defer c.mu.Unlock()
		ctx := r.Context()
		who := mw.EmailFromContext(ctx)
		setFlag := func(on bool) error {
			_, err := c.pool.Exec(ctx, `UPDATE agent_state SET enabled=$1, updated_by=NULLIF($2,''), updated_at=NOW() WHERE id=1`, on, who)
			return err
		}
		syncDeployment := func(on bool) error {
			if c.client == nil {
				return nil
			}
			cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
			defer cancel()
			d, err := c.client.Beta.Deployments.Get(cctx, c.deploymentID, anthropic.BetaDeploymentGetParams{})
			if err != nil {
				return err
			}
			switch {
			case on && d.Status == anthropic.BetaManagedAgentsDeploymentStatusPaused:
				_, err = c.client.Beta.Deployments.Unpause(cctx, c.deploymentID, anthropic.BetaDeploymentUnpauseParams{})
			case !on && d.Status == anthropic.BetaManagedAgentsDeploymentStatusActive:
				_, err = c.client.Beta.Deployments.Pause(cctx, c.deploymentID, anthropic.BetaDeploymentPauseParams{})
			}
			return err
		}

		if *in.Enabled {
			if err := syncDeployment(true); err != nil {
				log.Printf("agent: unpause deployment: %v", err)
				fail(w, http.StatusBadGateway, "could not resume the schedule in Claude; the agent stays disabled")
				return
			}
			if err := setFlag(true); err != nil {
				failErr(w, r, http.StatusInternalServerError, "update failed", err)
				return
			}
		} else {
			if err := setFlag(false); err != nil {
				failErr(w, r, http.StatusInternalServerError, "update failed", err)
				return
			}
			if err := syncDeployment(false); err != nil {
				log.Printf("agent: pause deployment: %v", err)
				c.logEvent(ctx, false, who, "schedule in Claude could not be paused")
				// Agent tetap terkunci lewat flag database; beri tahu admin.
				p, _ := c.statusPayload(ctx)
				writeJSON(w, http.StatusOK, map[string]any{"data": p, "warning": "Agent is disabled, but the schedule in Claude could not be paused. Runs will start and stop immediately."})
				return
			}
		}
		c.logEvent(ctx, *in.Enabled, who, "")
		log.Printf("agent: %s set enabled=%v", who, *in.Enabled)
		p, err := c.statusPayload(ctx)
		if err != nil {
			failErr(w, r, http.StatusInternalServerError, "query failed", err)
			return
		}
		ok(w, p)
	}
}

func (c *AgentControl) logEvent(ctx context.Context, on bool, who, note string) {
	if _, err := c.pool.Exec(ctx, `INSERT INTO agent_events (enabled, actor, note) VALUES ($1, NULLIF($2,''), NULLIF($3,''))`, on, who, note); err != nil {
		log.Printf("agent: log event: %v", err)
	}
}

// historyTZ: tanggal di filter riwayat dibaca sebagai tanggal WIB.
const historyTZ = "Asia/Jakarta"

// History: GET /admin/agent/history?from=YYYY-MM-DD&to=YYYY-MM-DD
// Menggabungkan laporan dan perubahan status, terbaru dulu. Rentang maksimal 366 hari,
// maksimal 500 entri. Tanpa parameter: 30 hari terakhir.
func (c *AgentControl) History() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		loc, err := time.LoadLocation(historyTZ)
		if err != nil {
			loc = time.FixedZone("WIB", 7*3600)
		}
		today := time.Now().In(loc)
		today = time.Date(today.Year(), today.Month(), today.Day(), 0, 0, 0, 0, loc)
		parse := func(k string, def time.Time) (time.Time, bool) {
			v := r.URL.Query().Get(k)
			if v == "" {
				return def, true
			}
			t, err := time.ParseInLocation("2006-01-02", v, loc)
			return t, err == nil
		}
		from, ok1 := parse("from", today.AddDate(0, 0, -29))
		to, ok2 := parse("to", today)
		if !ok1 || !ok2 {
			fail(w, http.StatusBadRequest, "from/to must be YYYY-MM-DD")
			return
		}
		if to.Before(from) {
			fail(w, http.StatusBadRequest, "to must be on or after from")
			return
		}
		if to.Sub(from) > 366*24*time.Hour {
			fail(w, http.StatusBadRequest, "range is limited to 366 days")
			return
		}
		end := to.AddDate(0, 0, 1) // sampai akhir hari "to"
		rows, err := c.pool.Query(r.Context(), `
			SELECT * FROM (
				SELECT 'report' AS kind, r.id, r.title, NULL::boolean AS enabled, NULL::text AS actor, NULL::text AS note,
				       (SELECT COUNT(*) FROM jsonb_array_elements(r.highlights) h WHERE h->>'level' = 'urgent') AS urgent,
				       (SELECT COUNT(*) FROM agent_drafts d WHERE d.report_id = r.id) AS drafts,
				       (SELECT COUNT(*) FROM agent_drafts d WHERE d.report_id = r.id AND d.status = 'pending') AS pending,
				       r.created_at
				FROM agent_reports r WHERE r.created_at >= $1 AND r.created_at < $2
				UNION ALL
				SELECT 'status', e.id, NULL, e.enabled, e.actor, e.note, 0, 0, 0, e.created_at
				FROM agent_events e WHERE e.created_at >= $1 AND e.created_at < $2
			) x ORDER BY created_at DESC LIMIT 501`, from, end)
		if err != nil {
			failErr(w, r, http.StatusInternalServerError, "query failed", err)
			return
		}
		defer rows.Close()
		items := []map[string]any{}
		for rows.Next() {
			var kind string
			var id, urgent, drafts, pending int64
			var title, actor, note *string
			var enabled *bool
			var at time.Time
			if err := rows.Scan(&kind, &id, &title, &enabled, &actor, &note, &urgent, &drafts, &pending, &at); err != nil {
				failErr(w, r, http.StatusInternalServerError, "scan failed", err)
				return
			}
			it := map[string]any{"kind": kind, "id": id, "created_at": at}
			if kind == "report" {
				it["title"], it["urgent"], it["drafts"], it["pending"] = strp(title), urgent, drafts, pending
			} else {
				it["enabled"], it["actor"], it["note"] = enabled, strp(actor), strp(note)
			}
			items = append(items, it)
		}
		truncated := len(items) > 500
		if truncated {
			items = items[:500]
		}
		ok(w, map[string]any{
			"from": from.Format("2006-01-02"), "to": to.Format("2006-01-02"), "timezone": historyTZ,
			"items": items, "truncated": truncated,
		})
	}
}
