import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, ProtectedRoute } from "./lib/auth";
import Layout from "./components/Layout";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const OrdersPage = lazy(() => import("./pages/OrdersPage"));
const BoardPage = lazy(() => import("./pages/BoardPage"));
const PortfolioPage = lazy(() => import("./pages/PortfolioPage"));
const CaseStudiesPage = lazy(() => import("./pages/CaseStudiesPage"));
const CaseStudyEditorPage = lazy(() => import("./pages/CaseStudyEditorPage"));
const BlogPage = lazy(() => import("./pages/BlogPage"));
const BlogEditorPage = lazy(() => import("./pages/BlogEditorPage"));
const TestimonialsPage = lazy(() => import("./pages/TestimonialsPage"));
const ClientsPage = lazy(() => import("./pages/ClientsPage"));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage"));
const IdentityPage = lazy(() => import("./pages/IdentityPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const SeoPage = lazy(() => import("./pages/SeoPage"));
const AgentPage = lazy(() => import("./pages/AgentPage"));

const qc = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
  },
});

function Guard({ children }: { children: JSX.Element }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

function PageFallback() {
  return (
    <div className="flex min-h-[240px] items-center justify-center text-sm text-ink-secondary">
      Loading…
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter basename="/admin">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                element={
                  <Guard>
                    <Layout />
                  </Guard>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="orders/board" element={<BoardPage />} />
                <Route path="assistant" element={<AgentPage />} />
                <Route path="portfolio" element={<PortfolioPage />} />
                <Route path="case-studies" element={<CaseStudiesPage />} />
                <Route path="case-studies/new" element={<CaseStudyEditorPage />} />
                <Route path="case-studies/:id" element={<CaseStudyEditorPage />} />
                <Route path="blog" element={<BlogPage />} />
                <Route path="blog/new" element={<BlogEditorPage />} />
                <Route path="blog/:id" element={<BlogEditorPage />} />
                <Route path="testimonials" element={<TestimonialsPage />} />
                <Route path="clients" element={<ClientsPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="identity" element={<IdentityPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="seo" element={<SeoPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
