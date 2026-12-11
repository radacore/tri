package sanitize

import (
	"strings"
	"testing"
)

func TestSVG(t *testing.T) {
	in := `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40" preserveAspectRatio="xMidYMid meet" onload="alert(1)"><defs><linearGradient id="g1"><stop offset="0%" stop-color="#0158FE"/></linearGradient><clipPath id="c1"><rect width="10" height="10"/></clipPath></defs><script>alert(2)</script><rect width="10" onclick="x()" fill="url(#g1)"/><use href="#c1"/><use href="https://evil.com/x.svg#a"/><foreignObject><body xmlns="http://www.w3.org/1999/xhtml">x</body></foreignObject><a href="javascript:alert(3)"><text>hi</text></a></svg>`
	out := SanitizeSVG(in)
	for _, bad := range []string{"<script", "onload", "onclick", "foreignobject", "javascript:", "evil.com"} {
		if strings.Contains(strings.ToLower(out), bad) {
			t.Fatalf("masih ada %q di: %s", bad, out)
		}
	}
	for _, good := range []string{
		`xmlns="http://www.w3.org/2000/svg"`,
		`viewBox="0 0 120 40"`,
		`preserveAspectRatio="xMidYMid meet"`,
		`<linearGradient`,
		`<clipPath`,
		`<rect`,
		`href="#c1"`,
	} {
		if !strings.Contains(out, good) {
			t.Fatalf("elemen/atribut valid hilang %q dari: %s", good, out)
		}
	}
}

func TestHTML(t *testing.T) {
	in := `<p>halo</p><script>alert(1)</script><img src="x" onerror="a()"><img src="//evil.com/x.png"><img src="blob:https://x/1"><a href="javascript:alert(2)">k</a><a href="//evil.com/phish">p</a><a href="https://example.com" target="_blank">ext</a><figure><img src="/uploads/a.webp"><figcaption>cap</figcaption></figure>`
	out := SanitizeHTML(in)
	for _, bad := range []string{"<script", "onerror", "javascript:", "evil.com", "blob:"} {
		if strings.Contains(out, bad) {
			t.Fatalf("masih ada %q di: %s", bad, out)
		}
	}
	for _, good := range []string{
		"<p>halo</p>",
		"<figure>",
		"<figcaption>cap</figcaption>",
		`src="/uploads/a.webp"`,
		`rel="noopener noreferrer"`,
	} {
		if !strings.Contains(out, good) {
			t.Fatalf("hilang %q dari: %s", good, out)
		}
	}
}
