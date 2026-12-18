import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { easeOut } from '../motion/tokens.ts';
import { loadCurrentUser } from '../store/slices/authSlice.js';
import RenderErrorBoundary from '../components/common/RenderErrorBoundary.jsx';

// Auth Pages (Lazy loaded)
const Login = lazy(() => import('../pages/auth/Login.jsx'));

// Application Pages (Lazy loaded for fast initial app render)
const Dashboard = lazy(() => import('../pages/Dashboard.jsx'));
const NomenclatureMaster = lazy(() => import('../pages/NomenclatureMaster.jsx'));
const Vouchers = lazy(() => import('../pages/Vouchers.jsx'));
const Condemnations = lazy(() => import('../pages/Condemnations.jsx'));
const Reports = lazy(() => import('../pages/Reports.jsx'));
const Profile = lazy(() => import('../pages/shared/Profile.jsx'));
const EquipmentCentral = lazy(() => import('../pages/EquipmentCentral.jsx'));
const TaskPlanner = lazy(() => import('../pages/TaskPlanner.jsx'));
const RfidSimulator = lazy(() => import('../pages/RfidSimulator.jsx'));
const ItemsCatalog = lazy(() => import('../pages/ItemsCatalog.jsx'));

// Layout Wrapper
import Sidebar from '../components/layout/Sidebar.jsx';
import Navbar from '../components/layout/Navbar.jsx';

/* ─── Skeleton Page Loader ─────────────────────────────── */
const PageFallbackLoader = () => (
  <div
    className="route-loading-skeleton"
    role="status"
    aria-label="Loading page"
    aria-busy="true"
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--space-lg)',
      padding: 'var(--space-xl)',
      minHeight: '55vh',
    }}
  >
    {/* Title skeleton */}
    <div>
      <div className="skeleton skeleton-text" style={{ width: '35%', height: 26, marginBottom: 10 }} />
      <div className="skeleton skeleton-text" style={{ width: '50%', height: 14 }} />
    </div>

    {/* Stat cards skeleton */}
    <div className="stats-grid">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton skeleton-circle" style={{ width: 48, height: 48 }} />
          <div style={{ flex: 1 }}>
            <div className="skeleton skeleton-text" style={{ width: '55%', height: 12 }} />
            <div className="skeleton skeleton-text" style={{ width: '35%', height: 20, marginBottom: 0 }} />
          </div>
        </div>
      ))}
    </div>

    {/* Table skeleton */}
    <div className="card-farm" style={{ padding: 'var(--space-lg)' }}>
      <div className="skeleton skeleton-text" style={{ width: '25%', height: 18, marginBottom: 20 }} />
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} style={{ display: 'flex', gap: 'var(--space-md)', padding: '12px 0', borderBottom: '1px solid var(--border-color)' }}>
          <div className="skeleton skeleton-text" style={{ width: '20%', height: 14, marginBottom: 0 }} />
          <div className="skeleton skeleton-text" style={{ width: '15%', height: 14, marginBottom: 0 }} />
          <div className="skeleton skeleton-text" style={{ width: '30%', height: 14, marginBottom: 0 }} />
          <div className="skeleton skeleton-text" style={{ width: '10%', height: 14, marginBottom: 0 }} />
          <div className="skeleton" style={{ width: 60, height: 22, borderRadius: 12 }} />
        </div>
      ))}
    </div>
  </div>
);

const Layout = ({ children }) => {
  return (
    <div className="app-container dashboard-shell">
      {/* Global Background Photo, Grid & Watermark */}
      <div className="app-bg-photo" aria-hidden="true" />
      <div className="app-bg-overlay" aria-hidden="true" />
      <div className="app-bg-grid" aria-hidden="true" />
      <div className="app-bg-glow app-bg-glow--tl" aria-hidden="true" />
      <div className="app-bg-glow app-bg-glow--br" aria-hidden="true" />
      <div className="app-bg-watermark" aria-hidden="true">
        <span className="app-bg-word">INVENTORY</span>
      </div>

      <Navbar />
      <div className="app-body-layout">
        <Sidebar />
        <div className="app-main-area">
          <main className="main-content">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};

const ProtectedRoute = () => {
  const { isAuthenticated, loading, error } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  if (loading) {
    const loadingContent = <PageFallbackLoader />;
    return localStorage.getItem('accessToken')
      ? <Layout>{loadingContent}</Layout>
      : loadingContent;
  }

  if (!isAuthenticated) {
    if (localStorage.getItem('accessToken') && error) {
      return (
        <div className="dashboard-content">
          <div className="card-farm p-4 text-center" role="alert">
            <h2 className="h5 fw-bold mb-2">Could not restore your session</h2>
            <p className="text-muted mb-3">{error}</p>
            <button
              type="button"
              onClick={() => dispatch(loadCurrentUser())}
              className="btn btn-primary-farm press-scale me-2"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="btn btn-outline-secondary"
            >
              Sign in
            </button>
          </div>
        </div>
      );
    }
    return <Navigate to="/login" replace />;
  }

  return (
    <RenderErrorBoundary
      title="Inventory app unavailable"
      message="The app shell encountered an error. Reload the page to recover."
      onRetry={() => window.location.reload()}
      retryLabel="Reload page"
    >
      <Layout>
        <RenderErrorBoundary
          key={location.pathname}
          onRetry={() => window.location.reload()}
          retryLabel="Reload page"
        >
          <Suspense fallback={<PageFallbackLoader />}>
            <AnimatePresence mode="sync" initial={false}>
              <motion.div
                key={location.pathname}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={reduceMotion ? { duration: 0.25 } : { duration: 0.3, ease: easeOut }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </RenderErrorBoundary>
      </Layout>
    </RenderErrorBoundary>
  );
};

const AppRoutes = () => {
  const { isAuthenticated } = useSelector((state) => state.auth);

  return (
    <Suspense fallback={<PageFallbackLoader />}>
      <Routes>
        {/* Public Routes */}
        <Route
          path="/login"
          element={
            isAuthenticated ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Login />
            )
          }
        />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/items" element={<NomenclatureMaster />} />
          <Route path="/catalog" element={<ItemsCatalog />} />
          <Route path="/vouchers" element={<Vouchers />} />
          <Route path="/condemnations" element={<Condemnations />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/equipment-sets" element={<EquipmentCentral />} />
          <Route path="/tasks" element={<TaskPlanner />} />
          <Route path="/rfid-simulator" element={<RfidSimulator />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* Fallback Redirect */}
        <Route
          path="*"
          element={
            <Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />
          }
        />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
