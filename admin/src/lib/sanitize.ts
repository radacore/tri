const ALLOWED_TAGS = new Set([
  "p", "br", "hr", "h1", "h2", "h3", "h4",
  "ul", "ol", "li", "blockquote", "pre", "code",
  "strong", "b", "em", "i", "u", "s", "strike", "a",
  "img", "figure", "figcaption",
  "table", "thead", "tbody", "tr", "th", "td",
  "span", "div",
]);

const ALLOWED_ATTRS = new Set([
  "href", "src", "alt", "title", "class", "colspan", "rowspan",
  "target", "rel", "width", "height",
]);

const DROP_TAGS = new Set([
  "script", "style", "iframe", "object", "embed", "link", "meta",
  "foreignobject", "template", "noscript", "svg", "math",
]);

export function isSafeHref(v: string): boolean {
  const s = v.trim().toLowerCase();
  if (!s || s.startsWith("//")) return false;
  return (
    s.startsWith("https://") ||
    s.startsWith("http://") ||
    s.startsWith("mailto:") ||
    s.startsWith("/") ||
    s.startsWith("#")
  );
}

export function isSafeSrc(v: string): boolean {
  const s = v.trim().toLowerCase();
  if (!s || s.startsWith("//")) return false;
  return (
    s.startsWith("https://") ||
    s.startsWith("http://") ||
    s.startsWith("/") ||
    !s.includes(":")
  );
}

export function sanitizeHtml(dirty: string): string {
  if (!dirty || typeof dirty !== "string") return "";
  const doc = new DOMParser().parseFromString(dirty, "text/html");
  const walker = doc.createTreeWalker(
    doc.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT
  );
  const remove: Node[] = [];
  const unwrap: Element[] = [];
  const els: Element[] = [];

  while (walker.nextNode()) {
    if (walker.currentNode.nodeType === Node.COMMENT_NODE) {
      remove.push(walker.currentNode);
    } else {
      els.push(walker.currentNode as Element);
    }
  }

  for (const el of els) {
    const tag = el.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      if (DROP_TAGS.has(tag)) remove.push(el);
      else unwrap.push(el);
      continue;
    }
    for (const a of Array.from(el.attributes)) {
      const k = a.name.toLowerCase();
      if (k.startsWith("on") || k === "style" || !ALLOWED_ATTRS.has(k)) {
        el.removeAttribute(a.name);
        continue;
      }
      if (k === "href" && !isSafeHref(a.value)) el.removeAttribute(a.name);
      if (k === "src" && !isSafeSrc(a.value)) el.removeAttribute(a.name);
    }
    if (tag === "a" && el.getAttribute("target")?.toLowerCase() === "_blank") {
      el.setAttribute("rel", "noopener noreferrer");
    }
  }

  for (const el of unwrap) {
    const parent = el.parentNode;
    if (!parent) continue;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  }
  for (const r of remove) r.parentNode?.removeChild(r);
  return doc.body.innerHTML;
}
