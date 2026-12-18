import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cardHover, containerVariants, itemVariants } from '../motion/dashboard.js';
import { 
  Package, 
  Users, 
  FileSpreadsheet, 
  ShieldAlert, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Clock, 
  CheckCircle, 
  XCircle,
  Plus,
} from 'lucide-react';
import api from '../api/api.js';
import EquipmentHoldingsDonutCard from '../components/dashboard/EquipmentHoldingsDonutCard.jsx';
import { demoEquipmentStats } from '../components/dashboard/demoEquipmentStats.js';
import StockDistributionBarCard from '../components/dashboard/StockDistributionBarCard.jsx';
import RenderErrorBoundary from '../components/common/RenderErrorBoundary.jsx';

/* ─── Skeleton Loader ────────────────────────────────────── */
const SkeletonStatCard = () => (
  <div className="skeleton-card">
    <div className="skeleton skeleton-circle" style={{ width: 52, height: 52 }} />
    <div style={{ flex: 1 }}>
      <div className="skeleton skeleton-text" style={{ width: '60%', height: 12 }} />
      <div className="skeleton skeleton-text" style={{ width: '40%', height: 22, marginBottom: 0 }} />
    </div>
  </div>
);

const SkeletonTable = () => (
  <div className="card-farm p-4">
    <div className="skeleton skeleton-text mb-3" style={{ width: '35%', height: 18 }} />
    {[1,2,3].map(i => (
      <div key={i} className="d-flex gap-3 mb-3 align-items-center" style={{ padding: '8px 0', borderBottom: '1px solid var(--border-color)' }}>
        <div className="skeleton skeleton-text" style={{ width: '20%', height: 14, marginBottom: 0 }} />
        <div className="skeleton skeleton-text" style={{ width: '15%', height: 14, marginBottom: 0 }} />
        <div className="skeleton skeleton-text" style={{ width: '25%', height: 14, marginBottom: 0 }} />
        <div className="skeleton skeleton-text" style={{ width: '15%', height: 14, marginBottom: 0 }} />
        <div className="skeleton" style={{ width: 60, height: 22, borderRadius: 12 }} />
      </div>
    ))}
  </div>
);

/* ─── Stat Card Component ────────────────────────── */
const StatCard = ({ icon: Icon, label, value, note, bgColor, iconColor, onClick, pressed }) => (
  <motion.div
    variants={itemVariants}
    whileHover={cardHover}
    className="stat-card-modern dashboard-stat-card"
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    aria-pressed={pressed}
    onClick={onClick}
    onKeyDown={onClick && (event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onClick();
      }
    })}
  >
    <div className="dashboard-stat-icon" style={{ background: bgColor }}>
      <Icon size={22} style={{ color: iconColor }} />
    </div>
    <div className="dashboard-stat-copy">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="dashboard-stat-note">{note}</div>
    </div>
  </motion.div>
);

/* ─── Status Badge ───────────────────────────────────────── */
const StatusBadge = ({ status }) => {
  switch (status) {
    case 'disposed':
      return <span className="badge bg-secondary rounded-pill">Disposed</span>;
    case 'approved':
      return <span className="badge status-chip status-chip--approved rounded-pill"><CheckCircle size={10} /> Approved</span>;
    case 'rejected':
      return <span className="badge status-chip status-chip--rejected rounded-pill"><XCircle size={10} /> Rejected</span>;
    default:
      return <span className="badge status-chip status-chip--pending rounded-pill"><Clock size={10} /> Pending</span>;
  }
};

/* ═══════════════════════════════════════════════════════════ */
/*  DASHBOARD COMPONENT                                       */
/* ═══════════════════════════════════════════════════════════ */
function usePendingRows(resource, user, recent) {
  const [enabled, setEnabled] = useState(false);
  const pending = enabled && user?.role === 'master';
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', user?._id, resource, 'pending'],
    enabled: pending,
    queryFn: async ({ signal }) => {
      const response = await api.get('/' + resource, { params: { status: 'pending', limit: 6 }, signal });
      return response.data.data[resource === 'vouchers' ? 'vouchers' : 'boards'];
    },
  });
  return {
    pending,
    toggle: () => setEnabled(previous => !previous),
    rows: pending ? data ?? [] : recent ?? [],
    message: isLoading ? 'Loading?' : isError ? 'Could not load pending records.' : 'No pending records.',
  };
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const {
    data: dashboardData,
    isPending: loading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboard', user?._id, user?.role],
    enabled: Boolean(user?._id),
    queryFn: async ({ signal }) => {
      const response = await api.get('/analytics/dashboard', { signal });
      if (!response.data.success) throw new Error('Failed to load dashboard metrics');
      return response.data.data;
    },
    staleTime: 15_000,
    retry: 1,
  });
  const stats = dashboardData?.summary ?? null;
  const [chartSource, setChartSource] = useState(() =>
    localStorage.getItem('dashboard.chartSource') ?? (import.meta.env.DEV ? 'demo' : 'inventory')
  );
  const demo = chartSource === 'demo';
  const chartStats = demo ? demoEquipmentStats : stats;
  const changeChartSource = source => {
    setChartSource(source);
    localStorage.setItem('dashboard.chartSource', source);
  };
  const vouchers = usePendingRows('vouchers', user, dashboardData?.recentVouchers);
  const boards = usePendingRows('condemnations', user, dashboardData?.recentCondemnations);
  const recentVouchers = vouchers.rows;
  const recentCondemnations = boards.rows;

  if (error && !dashboardData) {
    return (
      <div className="dashboard-content">
        <div className="card-farm p-4 text-center" style={{ borderLeft: '4px solid var(--accent-red)' }}>
          <h4 className="fw-bold mb-2" style={{ color: 'var(--accent-red)' }}>Dashboard unavailable</h4>
          <p className="text-muted mb-3">{error.response?.data?.message || error.message || 'Failed to load dashboard metrics'}</p>
          <button onClick={() => refetch()} className="btn btn-primary-farm press-scale">Retry Request</button>
        </div>
      </div>
    );
  }

  const isMaster = user?.role === 'master';

  /* ─── Skeleton State ─── */
  if (loading) {
    return (
      <div className="dashboard-content dashboard-loading">
        <div className="dashboard-page-heading">
          <div className="skeleton skeleton-text" style={{ width: '40%', height: 26 }} />
          <div className="skeleton skeleton-text mt-2" style={{ width: '55%', height: 14 }} />
        </div>
        <div className="dashboard-analytics">
          <div className="dashboard-chart-skeleton skeleton" />
          <div className="dashboard-chart-skeleton skeleton" />
        </div>
        <div className="stats-grid dashboard-metrics-grid">
          {[1, 2, 3, 4].map((i) => <SkeletonStatCard key={i} />)}
        </div>
        <div className="two-col-layout">
          <SkeletonTable />
          <SkeletonTable />
        </div>
      </div>
    );
  }

  const dateLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <motion.div 
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="dashboard-content"
    >
      {error && dashboardData && (
        <div className="card-farm p-3 mb-3" role="status">
          <span className="me-3">Dashboard data could not be refreshed.</span>
          <button type="button" onClick={() => refetch()} className="btn btn-outline-secondary btn-sm">
            Retry
          </button>
        </div>
      )}
      <motion.div variants={itemVariants} className="dashboard-page-heading">
        <div>
          <div className="dashboard-overline">Inventory management system</div>
          <h1 className="dashboard-title">
            {isMaster ? 'BEG & Centre Stores Headquarters' : `${user?.establishmentName} Stores`}
          </h1>
          <p className="dashboard-subtitle">
            {isMaster ? `${dateLabel} · Centralized supervision and audit trail` : 'Unit store accounting, receipt and issue voucher logs'}
          </p>
        </div>
        <div className="dashboard-actions">
          {isMaster ? (
            <button
              onClick={() => navigate('/vouchers')}
              className="btn btn-primary-farm press-scale"
            >
              <Plus size={16} /> Log Voucher
            </button>
          ) : (
            <button 
              onClick={() => navigate('/vouchers', { state: { createType: 'receipt' } })} 
              className="btn btn-primary-farm press-scale"
            >
              <Plus size={16} /> Log Receipt
            </button>
          )}
          {!isMaster && (
            <button 
              onClick={() => navigate('/vouchers', { state: { createType: 'issue' } })} 
              className="btn btn-primary-farm press-scale dashboard-issue-button"
            >
              <Plus size={16} /> Log Issue
            </button>
          )}
        </div>
      </motion.div>

      <div className="dashboard-analytics">
        <RenderErrorBoundary
          title="Stock distribution unavailable"
          message="This dashboard widget encountered an error."
          retryLabel="Retry widget"
        >
          <StockDistributionBarCard key={chartSource} stats={chartStats} demo={demo} />
        </RenderErrorBoundary>
        <RenderErrorBoundary
          title="Equipment analytics unavailable"
          message="This dashboard widget encountered an error."
          retryLabel="Retry widget"
        >
          <EquipmentHoldingsDonutCard key={chartSource} stats={chartStats} source={chartSource} onSourceChange={changeChartSource} />
        </RenderErrorBoundary>
      </div>

      <motion.div variants={containerVariants} className="stats-grid dashboard-metrics-grid">
        {isMaster ? (
          <>
            <StatCard icon={Package} label="Items Cataloged" value={stats?.nomenclatureCount || 0} note="Active nomenclature" bgColor="rgba(34, 197, 94, 0.10)" iconColor="#16A34A" />
            <StatCard icon={Users} label="Establishments" value={stats?.establishmentCount || 0} note="Units under HQ" bgColor="rgba(59, 130, 246, 0.10)" iconColor="#2563EB" />
            <StatCard icon={FileSpreadsheet} label="Pending Vouchers" value={stats?.pendingVouchers || 0} note={vouchers.pending ? "Show recent vouchers" : "Filter table below"} onClick={vouchers.toggle} pressed={vouchers.pending} bgColor="rgba(168, 85, 247, 0.10)" iconColor="#9333EA" />
            <StatCard icon={ShieldAlert} label="Pending Condemnations" value={stats?.pendingCondemnations || 0} note={boards.pending ? "Show recent boards" : "Filter table below"} onClick={boards.toggle} pressed={boards.pending} bgColor="rgba(249, 115, 22, 0.10)" iconColor="#EA580C" />
          </>
        ) : (
          <>
            <StatCard icon={Package} label="Items In Stock" value={stats?.stockItemsCount || 0} note="Available in your store" bgColor="rgba(34, 197, 94, 0.10)" iconColor="#16A34A" />
            <StatCard icon={FileSpreadsheet} label="My Pending Vouchers" value={stats?.pendingVouchers || 0} note="Awaiting review" bgColor="rgba(59, 130, 246, 0.10)" iconColor="#2563EB" />
            <StatCard icon={ShieldAlert} label="Pending Condemnations" value={stats?.pendingCondemnations || 0} note="Boards in progress" bgColor="rgba(168, 85, 247, 0.10)" iconColor="#9333EA" />
            <StatCard icon={ShieldAlert} label="Low Stock Items" value={stats?.lowStockCount || 0} note="Below minimum level" bgColor="rgba(249, 115, 22, 0.10)" iconColor={stats?.lowStockCount > 0 ? '#EA580C' : '#16A34A'} />
          </>
        )}
      </motion.div>

      <motion.div variants={containerVariants} className="two-col-layout">
        {/* Recent Vouchers */}
        <motion.div variants={itemVariants} whileHover={cardHover} className="card-farm glass-panel dashboard-table-card d-flex flex-column gap-3">
          <div className="d-flex justify-content-between align-items-center">
            <h3 className="dashboard-table-title">
              {vouchers.pending ? 'Latest pending vouchers' : isMaster ? 'Recent Vouchers Submitted' : 'My Recent Vouchers'}
            </h3>
            <button onClick={() => navigate('/vouchers')} className="dashboard-view-all">
              View All
            </button>
          </div>

          <div className="table-responsive-farm">
            <table className="table table-hover glass-table dashboard-table dashboard-vouchers-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Voucher No</th>
                  <th>Type</th>
                  <th>{isMaster ? 'Establishment' : <>Destination/<wbr />Origin</>}</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentVouchers.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="text-center py-4 text-muted">{vouchers.pending ? vouchers.message : 'No vouchers submitted recently.'}</td>
                  </tr>
                ) : (
                  recentVouchers.map((v, index) => (
                    <motion.tr
                      key={v._id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.28, delay: index * 0.045 }}
                      className="table-row-interactive"
                      tabIndex={0}
                      onClick={() => navigate('/vouchers', { state: { selectVoucherId: v._id } })}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          navigate('/vouchers', { state: { selectVoucherId: v._id } });
                        }
                      }}
                    >
                      <td><span className="fw-bold text-success">{v.voucherNo}</span></td>
                      <td>
                        {v.type === 'receipt' ? (
                          <span className="text-success fw-semibold d-flex align-items-center"><ArrowDownLeft size={14} className="me-1" /> Receipt</span>
                        ) : (
                          <span className="text-danger fw-semibold d-flex align-items-center"><ArrowUpRight size={14} className="me-1" /> Issue</span>
                        )}
                      </td>
                      <td>
                        <span className="dashboard-record-label">{isMaster ? 'Establishment' : v.type === 'receipt' ? 'From' : 'To'} </span>
                        {isMaster ? v.submittedBy?.establishmentName : (v.type === 'receipt' ? v.origin : v.destination)}
                      </td>
                      <td>{new Date(v.date).toLocaleDateString('en-IN')}</td>
                      <td><StatusBadge status={v.status} /></td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Recent Condemnation Boards */}
        <motion.div variants={itemVariants} whileHover={cardHover} className="card-farm glass-panel dashboard-table-card d-flex flex-column gap-3">
          <div className="d-flex justify-content-between align-items-center">
            <h3 className="dashboard-table-title">
              {boards.pending ? 'Latest pending boards' : isMaster ? 'Recent Condemnation Boards' : 'Condemnation & Safety Logs'}
            </h3>
            <button onClick={() => navigate('/condemnations')} className="dashboard-view-all">
              View All
            </button>
          </div>

          <div className="table-responsive-farm">
            <table className="table table-hover glass-table dashboard-table dashboard-condemnations-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Board No</th>
                  <th>Establishment</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentCondemnations.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="text-center py-4 text-muted">{boards.pending ? boards.message : 'No condemnation board records logged.'}</td>
                  </tr>
                ) : (
                  recentCondemnations.map((c, index) => (
                    <motion.tr
                      key={c._id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.28, delay: index * 0.045 }}
                      className="table-row-interactive"
                      tabIndex={0}
                      onClick={() => navigate('/condemnations', { state: { selectBoardId: c._id } })}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          navigate('/condemnations', { state: { selectBoardId: c._id } });
                        }
                      }}
                    >
                      <td><span className="fw-bold text-success">{c.boardNo}</span></td>
                      <td>{isMaster ? c.establishment?.establishmentName : user?.establishmentName}</td>
                      <td>{new Date(c.date).toLocaleDateString('en-IN')}</td>
                      <td><StatusBadge status={c.status} /></td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

export default Dashboard;
