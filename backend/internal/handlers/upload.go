package handlers

import (
	"bytes"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/chai2010/webp"
	"github.com/google/uuid"
	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
	"brandingpulse/backend/internal/config"
	"brandingpulse/backend/internal/sanitize"
)

const (
	maxUploadBytes = 10 << 20 // 10MB
	maxWidth       = 2560
	maxDecodeDim   = 8192
	maxDecodePx    = 25_000_000 // ~25MP, cegah decompression bomb OOM
)

// UploadFile accepts multipart image (max 10MB), SVG passthrough, raster to WebP q82.
func UploadFile(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, maxUploadBytes+(1<<20))
		if err := r.ParseMultipartForm(maxUploadBytes + (1 << 20)); err != nil {
			fail(w, http.StatusBadRequest, "file too large (max 10MB)")
			return
		}
		if r.MultipartForm != nil {
			defer r.MultipartForm.RemoveAll()
		}
		f, hdr, err := r.FormFile("file")
		if err != nil {
			// try alternate field name "image"
			f, hdr, err = r.FormFile("image")
			if err != nil {
				fail(w, http.StatusBadRequest, "file field is required")
				return
			}
		}
		defer f.Close()
		if hdr.Size > maxUploadBytes {
			fail(w, http.StatusBadRequest, "file too large (max 10MB)")
			return
		}
		raw, err := io.ReadAll(io.LimitReader(f, maxUploadBytes+1))
		if err != nil {
			fail(w, http.StatusBadRequest, "failed to read file")
			return
		}
		if int64(len(raw)) > maxUploadBytes {
			fail(w, http.StatusBadRequest, "file too large (max 10MB)")
			return
		}
		ct := http.DetectContentType(raw)
		name := strings.ToLower(hdr.Filename)
		trimmed := bytes.TrimSpace(raw)
		looksLikeSVG := bytes.HasPrefix(trimmed, []byte("<svg")) ||
			(bytes.HasPrefix(trimmed, []byte("<?xml")) && bytes.Contains(trimmed[:min(len(trimmed), 1024)], []byte("<svg")))
		isSVG := strings.HasSuffix(name, ".svg") || ct == "image/svg+xml" || (!strings.HasPrefix(ct, "image/") && looksLikeSVG)
		if err := os.MkdirAll(cfg.UploadDir, 0o755); err != nil {
			fail(w, http.StatusInternalServerError, "upload dir unavailable")
			return
		}
		id := uuid.NewString()
		if isSVG {
			// SVG passthrough: basic sanity (must look like XML/SVG)
			trimmed := bytes.TrimSpace(raw)
			if !(bytes.HasPrefix(trimmed, []byte("<")) && bytes.Contains(trimmed, []byte("svg"))) {
				fail(w, http.StatusBadRequest, "invalid SVG file")
				return
			}
			// H1: allowlist-sanitize agar <script>/event handler tak tersimpan
			clean := sanitize.SanitizeSVG(string(raw))
			if strings.TrimSpace(clean) == "" {
				fail(w, http.StatusBadRequest, "SVG rejected by sanitizer")
				return
			}
			raw = []byte(clean)
			fname := id + ".svg"
			if err := os.WriteFile(filepath.Join(cfg.UploadDir, fname), raw, 0o644); err != nil {
				fail(w, http.StatusInternalServerError, "failed to save file")
				return
			}
			ok(w, map[string]any{
				"url": "/uploads/" + fname, "width": nil, "height": nil,
				"size_kb": float64(len(raw)) / 1024.0, "format": "svg",
			})
			return
		}
		if !strings.HasPrefix(ct, "image/") {
			fail(w, http.StatusBadRequest, "only image files are allowed")
			return
		}
		imgCfg, _, err := image.DecodeConfig(bytes.NewReader(raw))
		if err != nil {
			fail(w, http.StatusBadRequest, "unsupported image format")
			return
		}
		if imgCfg.Width <= 0 || imgCfg.Height <= 0 || imgCfg.Width > maxDecodeDim || imgCfg.Height > maxDecodeDim || int64(imgCfg.Width)*int64(imgCfg.Height) > maxDecodePx {
			fail(w, http.StatusBadRequest, "image dimensions too large")
			return
		}
		img, _, err := image.Decode(bytes.NewReader(raw))
		if err != nil {
			fail(w, http.StatusBadRequest, "unsupported image format")
			return
		}
		bounds := img.Bounds()
		srcW, srcH := bounds.Dx(), bounds.Dy()
		dstW, dstH := srcW, srcH
		if srcW > maxWidth || srcH > maxWidth {
			scale := float64(maxWidth) / float64(max(srcW, srcH))
			dstW = max(1, int(float64(srcW)*scale))
			dstH = max(1, int(float64(srcH)*scale))
			dst := image.NewRGBA(image.Rect(0, 0, dstW, dstH))
			draw.ApproxBiLinear.Scale(dst, dst.Bounds(), img, bounds, draw.Over, nil)
			img = dst
		}
		var buf bytes.Buffer
		if err := webp.Encode(&buf, img, &webp.Options{Lossless: false, Quality: 82}); err != nil {
			fail(w, http.StatusInternalServerError, "failed to encode webp")
			return
		}
		fname := id + ".webp"
		if err := os.WriteFile(filepath.Join(cfg.UploadDir, fname), buf.Bytes(), 0o644); err != nil {
			fail(w, http.StatusInternalServerError, "failed to save file")
			return
		}
		ok(w, map[string]any{
			"url":     "/uploads/" + fname,
			"width":   dstW,
			"height":  dstH,
			"size_kb": float64(buf.Len()) / 1024.0,
			"format":  "webp",
		})
	}
}
