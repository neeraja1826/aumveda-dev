import { useEffect, useState } from 'react';
import {
  getDashboardSummary,
  getFinanceSummary,
} from '../services/adminService.js';
import {
  AyurvedicHeroBanner,
  AyurvedicLeafDoodle,
  MortarPestleDoodle,
  LotusFlowerDoodle,
  TeaCupDoodle,
  BottleTonicDoodle,
} from '../components/AyurvedicDoodles.jsx';

const metrics = [
  ['Products', 'total_products', MortarPestleDoodle, 'Active formulations in catalog'],
  ['Active products', 'active_products', MortarPestleDoodle, 'Available products in the catalog'],
  ['Orders', 'total_orders', TeaCupDoodle, 'Customer wellness remedy orders'],
  ['Placed orders', 'placed_orders', TeaCupDoodle, 'Orders awaiting processing'],
  ['Processing orders', 'processing_orders', TeaCupDoodle, 'Orders currently being fulfilled'],
  ['Shipped orders', 'shipped_orders', TeaCupDoodle, 'Orders in transit'],
  ['Customers', 'total_customers', LotusFlowerDoodle, 'Registered holistic wellness profiles'],
  ['Vendors', 'total_vendors', BottleTonicDoodle, 'Verified herbal suppliers & partners'],
  ['Approved vendors', 'approved_vendors', BottleTonicDoodle, 'Approved marketplace partners'],
  ['Pending products', 'pending_products', AyurvedicLeafDoodle, 'Formulations awaiting catalog review'],
  ['Pending vendors', 'pending_vendors', AyurvedicLeafDoodle, 'Supplier accounts to onboard'],
  ['Paid orders', 'paid_orders', TeaCupDoodle, 'Orders with completed payment'],
  ['Payment pending', 'pending_payment_orders', AyurvedicLeafDoodle, 'Orders awaiting payment'],
];

const financeMetrics = [
  ['Platform commission', 'commission_total'],
  ['Refunds recorded', 'refunds_total'],
  ['Payouts paid', 'paid_payouts_total'],
  ['Payouts pending', 'outstanding_payouts_total'],
];

function formatInr(value) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(amount)
    : '—';
}

function formatSalesByCurrency(values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) {
    return '—';
  }
  const entries = Object.entries(values);
  if (!entries.length) return '—';

  return entries.map(([currency, value]) => {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return `${currency}: —`;
    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency,
        maximumFractionDigits: 2,
      }).format(amount);
    } catch {
      return `${currency} ${amount.toLocaleString('en-IN')}`;
    }
  }).join(' · ');
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [financeSummary, setFinanceSummary] = useState(null);
  const [financeError, setFinanceError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      getDashboardSummary(),
      getFinanceSummary(),
    ]).then(([dashboardResult, financeResult]) => {
      if (!active) return;

      if (dashboardResult.status === 'fulfilled') {
        setSummary(dashboardResult.value);
      } else {
        setError(
          dashboardResult.reason.message ||
          'Unable to load dashboard statistics.'
        );
      }

      if (financeResult.status === 'fulfilled') {
        setFinanceSummary(financeResult.value);
      } else {
        setFinanceError(
          financeResult.reason.message ||
          'Unable to load finance overview.'
        );
      }
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [reload]);

  const refreshDashboard = () => {
    setLoading(true);
    setError('');
    setFinanceError('');
    setReload((current) => current + 1);
  };

  return (
    <section className="module-page dashboard-page">
      <AyurvedicHeroBanner
        eyebrow="AUMVEDA OPERATIONS CONSOLE"
        title="Store Overview & Holistic Metrics"
        description="Real-time operations, fulfillment metrics, and inventory overview."
        badgeText="Live Operations"
        doodle="leaf"
      >
        <button
          type="button"
          className="primary-button dashboard-refresh-button"
          onClick={refreshDashboard}
          disabled={loading}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </AyurvedicHeroBanner>

      {loading && (
        <div className="dashboard-loading-card">
          <div className="dashboard-spinner" />
          <span>Loading operations data…</span>
        </div>
      )}

      {error && (
        <div className="error-state dashboard-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="secondary-button"
            onClick={refreshDashboard}
            disabled={loading}
          >
            Try again
          </button>
        </div>
      )}

      {summary && (
        <div className="dashboard-metrics">
            {metrics.map(([label, key, Icon, subtitle]) => {
              const isPending = key.includes('pending');
              return (
                <article className={`dashboard-metric${isPending ? ' is-pending' : ''}`} key={key}>
                  <div className="dashboard-metric-header">
                    <span>{label}</span>
                    <span className={`dashboard-metric-badge${isPending ? ' badge-pending' : ' badge-normal'}`}>
                      {isPending ? 'Action' : 'Active'}
                    </span>
                  </div>
                  <div className="dashboard-metric-body">
                    <strong>{Number(summary[key] ?? 0).toLocaleString('en-IN')}</strong>
                    <div className="dashboard-metric-icon-wrap">
                      <Icon size={26} color="var(--brand-primary)" opacity={0.85} />
                    </div>
                  </div>
                  <div className="dashboard-metric-subtitle">{subtitle}</div>
                </article>
              );
            })}
        </div>
      )}

      <section className="dashboard-finance-section">
        <div className="dashboard-section-heading">
          <div>
            <h2>Marketplace & finance overview</h2>
            <p>Live totals from the admin finance summary.</p>
          </div>
        </div>
        {financeError && (
          <div className="error-state dashboard-error" role="alert">
            <span>{financeError}</span>
          </div>
        )}
        {financeSummary && (
          <div className="dashboard-finance-grid">
            <article className="dashboard-finance-card dashboard-sales-card">
              <span>Gross paid sales</span>
              <strong>
                {formatSalesByCurrency(
                  financeSummary.gross_sales_by_currency
                )}
              </strong>
              <small>
                {Number(financeSummary.gross_sales_order_count ?? 0)
                  .toLocaleString('en-IN')} paid orders
              </small>
            </article>
            {financeMetrics.map(([label, key]) => (
              <article className="dashboard-finance-card" key={key}>
                <span>{label}</span>
                <strong>{formatInr(financeSummary[key])}</strong>
              </article>
            ))}
          </div>
        )}
      </section>

      {!loading && !error && !summary && (
        <div className="empty-state">No dashboard summary was returned.</div>
      )}

      <style>{`
        .dashboard-page {
          align-content: start;
          gap: 24px;
        }
        .dashboard-refresh-button {
          min-width: 90px;
        }
        .dashboard-error {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }
        .dashboard-loading-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 60px 24px;
          background: #FFFFFF;
          border: 1px solid #E7EAE2;
          border-radius: 18px;
          color: #5F6E64;
          font-size: 13.5px;
          gap: 14px;
          box-shadow: 0 4px 18px rgba(18, 61, 43, 0.03);
        }
        .dashboard-spinner {
          width: 30px;
          height: 30px;
          border: 3px solid #E8F0E7;
          border-top-color: #2E6950;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .dashboard-metrics {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 18px;
        }
        .dashboard-finance-section {
          display: grid;
          gap: 14px;
        }
        .dashboard-section-heading h2 {
          margin: 0;
          color: var(--brand-primary);
          font-family: 'Playfair Display', Georgia, serif;
          font-size: 22px;
        }
        .dashboard-section-heading p {
          margin: 5px 0 0;
          color: #78857c;
          font-size: 12px;
        }
        .dashboard-finance-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 14px;
        }
        .dashboard-finance-card {
          display: flex;
          min-width: 0;
          min-height: 110px;
          flex-direction: column;
          justify-content: space-between;
          gap: 9px;
          padding: 18px;
          background: #fff;
          border: 1px solid #e7eae2;
          border-radius: 14px;
          box-shadow: 0 4px 16px -2px rgba(18, 61, 43, .04);
        }
        .dashboard-finance-card span {
          color: #68766d;
          font-size: 12px;
          font-weight: 600;
        }
        .dashboard-finance-card strong {
          color: var(--brand-primary);
          font-size: 20px;
          overflow-wrap: anywhere;
        }
        .dashboard-finance-card small {
          color: #879188;
          font-size: 11px;
        }
        .dashboard-metric {
          min-height: 148px;
          padding: 22px 24px;
          background: #FFFFFF;
          border: 1px solid #E7EAE2;
          border-radius: 18px;
          box-shadow: 0 4px 16px -2px rgba(18, 61, 43, 0.04);
          transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.22s, border-color 0.22s;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          position: relative;
        }
        .dashboard-metric:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 30px -4px rgba(18, 61, 43, 0.10);
          border-color: #BED8BD;
        }
        .dashboard-metric.is-pending {
          border-left: 4.5px solid #D9A52E;
        }
        .dashboard-metric-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .dashboard-metric span {
          color: #5F6E64;
          font-size: 12.5px;
          font-weight: 600;
          letter-spacing: 0.2px;
        }
        .dashboard-metric-badge {
          font-size: 10.5px;
          font-weight: 700;
          padding: 3px 10px;
          border-radius: 14px;
          letter-spacing: 0.3px;
        }
        .badge-normal {
          background: #EDF6EB;
          color: #28653F;
          border: 1px solid #C8E6C9;
        }
        .badge-pending {
          background: #FFF8E1;
          color: #8D6E18;
          border: 1px solid #FFE082;
        }
        .dashboard-metric-body {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          margin-top: 14px;
        }
        .dashboard-metric strong {
          display: block;
          margin-top: 0;
          color: var(--brand-primary);
          font-family: 'Playfair Display', Georgia, serif;
          font-size: 34px;
          font-weight: 700;
          letter-spacing: -0.5px;
          line-height: 1.1;
        }
        .dashboard-metric-icon-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 50px;
          height: 50px;
          border-radius: 15px;
          background: linear-gradient(135deg, #F8FAF7 0%, #E8F0E7 100%);
          border: 1.5px solid #DCEADC;
          box-shadow: 0 2px 8px rgba(18, 61, 43, 0.05);
          transition: transform 0.2s ease;
        }
        .dashboard-metric:hover .dashboard-metric-icon-wrap {
          transform: scale(1.04);
        }
        .dashboard-metric-subtitle {
          color: #8A968E;
          font-size: 11.5px;
          margin-top: 10px;
          font-weight: 500;
        }

        @media (max-width: 900px) {
          .dashboard-metrics {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
          }
          .dashboard-finance-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 540px) {
          .dashboard-metrics, .dashboard-finance-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </section>
  );
}

