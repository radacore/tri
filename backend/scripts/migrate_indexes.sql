-- Indeks tambahan untuk performa query admin & publik (idempoten).
CREATE INDEX IF NOT EXISTS idx_order_history_order_created
  ON order_status_history (order_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_orders_created_desc
  ON orders (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_status_created
  ON orders (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portfolio_published_sort
  ON portfolio_items (published, sort_order ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portfolio_category
  ON portfolio_items (category);

CREATE INDEX IF NOT EXISTS idx_blog_published_date
  ON blog_posts (published, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_case_studies_published_created
  ON case_studies (published, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_testimonials_published_featured
  ON testimonials (published, featured DESC, created_at DESC);

-- Hapus indeks duplikat slug jika masih ada (kolom slug sudah punya UNIQUE index).
DROP INDEX IF EXISTS idx_blog_slug;
DROP INDEX IF EXISTS idx_case_studies_slug;
