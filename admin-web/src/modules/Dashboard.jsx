import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Box,
  Clock3,
  IndianRupee,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Store,
  Truck,
  UsersRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  getDashboardSummary,
  getFinanceSummary,
} from '../services/adminService.js';
import { AyurvedicHeroBanner } from '../components/AyurvedicDoodles.jsx';

const overviewMetrics = [
  { label: 'Total Products', key: 'total_products', Icon: Box, tone: 'green' },
  { label: 'Total Vendors', key: 'total_vendors', Icon: Store, tone: 'orange' },
  { label: 'Total Customers', key: 'total_customers', Icon: UsersRound, tone: 'purple' },
  { label: 'Total Orders', key: 'total_orders', Icon: ShoppingBag, tone: 'blue' },
];

const categoryColors = [
  '#6cb66f',
  '#f0be4f',
  '#c778e8',
  '#83b8ed',
  '#ed8299',
  '#efa16e',
];

const orderFlowIcons = {
  Placed: Clock3,
  Processing: PackageCheck,
  Shipped: Truck,
  Paid: IndianRupee,
};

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

function formatCompactInr(value) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(amount)
    : '—';
}

function formatDateLabel(value) {
  if (!value) return '—';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
      });
}

function formatStatus(value) {
  return String(value || 'unknown')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatOrderAmount(value, currency) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency || 'INR'} ${amount.toLocaleString('en-IN')}`;
  }
}

function formatQuantity(value) {
  const quantity = Number(value);
  return Number.isFinite(quantity)
    ? quantity.toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : '—';
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [financeSummary, setFinanceSummary] = useState(null);
  const [financeError, setFinanceError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [trendDays, setTrendDays] = useState(30);
  const [financeMonths, setFinanceMonths] = useState(6);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      getDashboardSummary({
        trend_days: trendDays,
        finance_months: financeMonths,
      }),
      getFinanceSummary(),
    ]).then(([dashboardResult, financeResult]) => {
      if (!active) return;

      if (dashboardResult.status === 'fulfilled') {
        setSummary(dashboardResult.value);
        setError('');
      } else {
        setError(
          dashboardResult.reason.message ||
          'Unable to load dashboard statistics.'
        );
      }

      if (financeResult.status === 'fulfilled') {
        setFinanceSummary(financeResult.value);
        setFinanceError('');
      } else {
        setFinanceError(
          financeResult.reason.message ||
          'Unable to load finance overview.'
        );
      }
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [financeMonths, reload, trendDays]);

  function refreshDashboard() {
    setLoading(true);
    setError('');
    setFinanceError('');
    setReload((current) => current + 1);
  }

  function changeTrendDays(event) {
    setLoading(true);
    setError('');
    setTrendDays(Number(event.target.value));
  }

  function changeFinanceMonths(event) {
    setLoading(true);
    setError('');
    setFinanceMonths(Number(event.target.value));
  }

  const categorySales = Array.isArray(summary?.sales_by_category)
    ? summary.sales_by_category
    : [];
  const categoryTotal = categorySales.reduce(
    (total, category) => total + Number(category.value || 0),
    0
  );
  const trend = Array.isArray(summary?.order_trend)
    ? summary.order_trend
    : [];
  const financeTrend = Array.isArray(summary?.monthly_finance)
    ? summary.monthly_finance
    : [];
  const topProducts = Array.isArray(summary?.top_products)
    ? summary.top_products
    : [];
  const recentOrders = Array.isArray(summary?.recent_orders)
    ? summary.recent_orders
    : [];
  const orderFlow = Array.isArray(summary?.order_flow)
    ? summary.order_flow
    : [];

  return (
    <section className="module-page dashboard-page">
      <AyurvedicHeroBanner
        eyebrow="AUMVEDA OPERATIONS CONSOLE"
        title="Store Overview & Holistic Metrics"
        description="A unified view of products, orders, vendors, customers, and finance."
        badgeText="Live Operations"
        doodle="leaf"
      >
        <button
          type="button"
          className="primary-button dashboard-refresh-button"
          onClick={refreshDashboard}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'avd-spin' : ''} />
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </AyurvedicHeroBanner>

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

      {loading && !summary && (
        <div className="dashboard-loading-card">
          <div className="dashboard-spinner" />
          <span>Loading live store metrics…</span>
        </div>
      )}

      {summary && (
        <>
          <div className="dashboard-overview-grid">
            {overviewMetrics.map(({ label, key, Icon, tone }) => (
              <article
                className={`dashboard-overview-card dashboard-overview-card--${tone}`}
                key={key}
              >
                <span className="dashboard-overview-icon">
                  <Icon size={20} strokeWidth={1.9} />
                </span>
                <div className="dashboard-overview-copy">
                  <span>{label}</span>
                  <strong>
                    {Number(summary[key] ?? 0).toLocaleString('en-IN')}
                  </strong>
                </div>
              </article>
            ))}

            <article className="dashboard-overview-card dashboard-overview-card--rose">
              <span className="dashboard-overview-icon">
                <IndianRupee size={21} strokeWidth={1.9} />
              </span>
              <div className="dashboard-overview-copy">
                <span>Gross Paid Sales</span>
                <strong>
                  {formatSalesByCurrency(
                    financeSummary?.gross_sales_by_currency
                  )}
                </strong>
                <small>
                  {financeSummary
                    ? `${Number(financeSummary.gross_sales_order_count ?? 0)
                        .toLocaleString('en-IN')} paid orders`
                    : 'Finance summary unavailable'}
                </small>
              </div>
            </article>
          </div>
          {financeError && (
            <div className="error-state dashboard-error" role="alert">
              {financeError}
            </div>
          )}

          <div className="dashboard-primary-grid">
            <article className="dashboard-panel dashboard-trend-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Order Trend</h2>
                  <p>Orders created over the selected period</p>
                </div>
                <select
                  className="dashboard-range-select"
                  value={trendDays}
                  onChange={changeTrendDays}
                  aria-label="Order trend date range"
                >
                  <option value={7}>Last 7 Days</option>
                  <option value={30}>Last 30 Days</option>
                  <option value={90}>Last 90 Days</option>
                </select>
              </div>
              {trend.length ? (
                <div className="dashboard-chart dashboard-trend-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={trend}
                      margin={{ top: 10, right: 12, bottom: 0, left: -18 }}
                    >
                      <CartesianGrid
                        stroke="#e9eee8"
                        strokeDasharray="3 4"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatDateLabel}
                        tick={{ fill: '#78857b', fontSize: 10 }}
                        tickLine={false}
                        axisLine={{ stroke: '#dce5da' }}
                        minTickGap={22}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#78857b', fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        width={34}
                      />
                      <Tooltip
                        labelFormatter={(value) => formatDateLabel(value)}
                        formatter={(value) => [
                          `${Number(value).toLocaleString('en-IN')} orders`,
                          'Orders',
                        ]}
                        contentStyle={{
                          border: '1px solid #dfe8de',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="count"
                        stroke="#178236"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: '#178236', strokeWidth: 1 }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="dashboard-chart-empty">
                  No order activity in this period.
                </div>
              )}
            </article>

            <article className="dashboard-panel dashboard-category-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Sales by Category</h2>
                  <p>Paid sales in the selected finance period</p>
                </div>
              </div>
              {categorySales.length ? (
                <div className="dashboard-category-content">
                  <div className="dashboard-donut-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categorySales}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="60%"
                          outerRadius="88%"
                          paddingAngle={2}
                          stroke="none"
                        >
                          {categorySales.map((item, index) => (
                            <Cell
                              key={`${item.name}-${index}`}
                              fill={categoryColors[index % categoryColors.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => [formatInr(value), 'Sales']}
                          contentStyle={{
                            border: '1px solid #dfe8de',
                            borderRadius: 10,
                            fontSize: 12,
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="dashboard-donut-center">
                      <strong>{formatInr(categoryTotal)}</strong>
                      <span>Total Sales</span>
                    </div>
                  </div>
                  <div className="dashboard-category-legend">
                    {categorySales.map((category, index) => (
                      <div
                        className="dashboard-category-legend-row"
                        key={category.name}
                      >
                        <span
                          className="dashboard-legend-dot"
                          style={{
                            backgroundColor:
                              categoryColors[index % categoryColors.length],
                          }}
                        />
                        <span className="dashboard-category-name">
                          {category.name}
                        </span>
                        <strong>
                          {categoryTotal > 0
                            ? `${Math.round(
                                (Number(category.value) / categoryTotal) * 100
                              )}%`
                            : '0%'}
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="dashboard-chart-empty">
                  No paid sales by category in this period.
                </div>
              )}
            </article>

            <article className="dashboard-panel dashboard-flow-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Order Status (Flow)</h2>
                  <p>Current order and payment counts</p>
                </div>
              </div>
              <div className="dashboard-flow-list">
                {orderFlow.map((item, index) => {
                  const Icon = orderFlowIcons[item.label] || BadgeCheck;
                  return (
                    <div
                      className={`dashboard-flow-row dashboard-flow-row--${index}`}
                      key={item.label}
                    >
                      <span className="dashboard-flow-icon">
                        <Icon size={16} />
                      </span>
                      <span>{item.label}</span>
                      <strong>
                        {Number(item.value).toLocaleString('en-IN')}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </article>
          </div>

          <div className="dashboard-secondary-grid">
            <article className="dashboard-panel dashboard-finance-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Finance Overview</h2>
                  <p>Gross sales and paid vendor payouts by month</p>
                </div>
                <select
                  className="dashboard-range-select"
                  value={financeMonths}
                  onChange={changeFinanceMonths}
                  aria-label="Finance chart date range"
                >
                  <option value={3}>Last 3 Months</option>
                  <option value={6}>Last 6 Months</option>
                  <option value={12}>Last 12 Months</option>
                </select>
              </div>
              {financeTrend.length ? (
                <div className="dashboard-chart dashboard-finance-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={financeTrend}
                      margin={{ top: 12, right: 8, bottom: 0, left: -16 }}
                      barGap={5}
                    >
                      <CartesianGrid
                        stroke="#e9eee8"
                        strokeDasharray="3 4"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: '#78857b', fontSize: 10 }}
                        tickLine={false}
                        axisLine={{ stroke: '#dce5da' }}
                      />
                      <YAxis
                        tickFormatter={formatCompactInr}
                        tick={{ fill: '#78857b', fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        width={42}
                      />
                      <Tooltip
                        formatter={(value, name) => [
                          formatInr(value),
                          name === 'gross_sales' ? 'Gross Sales' : 'Vendor Payouts',
                        ]}
                        contentStyle={{
                          border: '1px solid #dfe8de',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                      <Bar
                        dataKey="gross_sales"
                        name="gross_sales"
                        fill="#087d32"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        dataKey="vendor_payouts"
                        name="vendor_payouts"
                        fill="#91d36f"
                        radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="dashboard-chart-empty">
                  No finance activity in this period.
                </div>
              )}
              <div className="dashboard-finance-legend">
                <span><i className="dashboard-finance-swatch dashboard-finance-swatch--sales" />Gross Sales</span>
                <span><i className="dashboard-finance-swatch dashboard-finance-swatch--payouts" />Vendor Payouts</span>
              </div>
            </article>

            <article className="dashboard-panel dashboard-products-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Top Selling Products</h2>
                  <p>By quantity sold in the selected finance period</p>
                </div>
              </div>
              {topProducts.length ? (
                <div className="dashboard-top-products">
                  {topProducts.map((product, index) => (
                    <div
                      className="dashboard-top-product"
                      key={`${product.name}-${index}`}
                    >
                      <span className="dashboard-product-rank">
                        {index + 1}
                      </span>
                      <span className="dashboard-product-icon">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            loading="lazy"
                          />
                        ) : (
                          <Box size={17} />
                        )}
                      </span>
                      <strong title={product.name}>{product.name}</strong>
                      <span className="dashboard-product-sold">
                        {formatQuantity(product.quantity_sold)} sold
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="dashboard-chart-empty">
                  No completed product sales in this period.
                </div>
              )}
            </article>

            <article className="dashboard-panel dashboard-recent-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Recent Orders</h2>
                  <p>Latest {recentOrders.length} orders</p>
                </div>
                <Link className="dashboard-view-all" to="/admin/orders">
                  View All <span aria-hidden="true">→</span>
                </Link>
              </div>
              {recentOrders.length ? (
                <div className="dashboard-recent-table-scroll">
                  <table className="dashboard-recent-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((order) => {
                        const statusClass = String(order.status || 'unknown')
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, '-');
                        return (
                          <tr key={order.id}>
                            <td title={order.order_number || order.id}>
                              {order.order_number || order.id}
                            </td>
                            <td title={order.customer_name}>
                              {order.customer_name}
                            </td>
                            <td>
                              {formatOrderAmount(
                                order.total_amount,
                                order.currency
                              )}
                            </td>
                            <td>
                              <span
                                className={`dashboard-order-status dashboard-order-status--${statusClass}`}
                              >
                                {formatStatus(order.status)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="dashboard-chart-empty">
                  No orders have been placed yet.
                </div>
              )}
            </article>
          </div>
        </>
      )}

      {!loading && !error && !summary && (
        <div className="empty-state">No dashboard metrics were returned.</div>
      )}

      <style>{`
        .dashboard-page {
          align-content: start;
          gap: 14px;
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
          min-height: 180px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 14px;
          border: 1px solid #e7eae2;
          border-radius: 16px;
          color: #5f6e64;
          background: #fff;
          font-size: 13px;
        }

        .dashboard-spinner {
          width: 30px;
          height: 30px;
          border: 3px solid #e8f0e7;
          border-top-color: #2e6950;
          border-radius: 50%;
          animation: dashboard-spin 0.8s linear infinite;
        }

        .dashboard-page .avd-spin {
          animation: dashboard-spin 0.8s linear infinite;
        }

        @keyframes dashboard-spin {
          to { transform: rotate(360deg); }
        }

        .dashboard-overview-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 10px;
        }

        .dashboard-overview-card {
          display: flex;
          min-width: 0;
          min-height: 82px;
          align-items: center;
          gap: 10px;
          padding: 12px;
          border: 1px solid var(--metric-border);
          border-radius: 13px;
          background: var(--metric-background);
          box-shadow: 0 3px 12px rgba(24, 55, 39, 0.035);
        }

        .dashboard-overview-icon {
          display: grid;
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          place-items: center;
          border-radius: 11px;
          color: var(--metric-accent);
          background: var(--metric-icon-background);
        }

        .dashboard-overview-copy {
          display: flex;
          min-width: 0;
          flex-direction: column;
          gap: 3px;
        }

        .dashboard-overview-copy > span {
          color: #26352d;
          font-size: 11px;
          font-weight: 650;
        }

        .dashboard-overview-copy > strong {
          color: #182b21;
          font-family: Georgia, "Times New Roman", serif;
          font-size: clamp(17px, 1.5vw, 22px);
          font-weight: 700;
          line-height: 1.1;
          overflow-wrap: anywhere;
        }

        .dashboard-overview-copy > small {
          color: #76847a;
          font-size: 9px;
        }

        .dashboard-overview-card--green {
          --metric-accent: #21863d;
          --metric-icon-background: #dff7e2;
          --metric-border: #d5e8d7;
          --metric-background: linear-gradient(120deg, #f8fff8, #eef9ef);
        }

        .dashboard-overview-card--orange {
          --metric-accent: #f07819;
          --metric-icon-background: #ffead8;
          --metric-border: #f0dfc9;
          --metric-background: linear-gradient(120deg, #fffdfa, #fff6eb);
        }

        .dashboard-overview-card--purple {
          --metric-accent: #8d32df;
          --metric-icon-background: #f0ddff;
          --metric-border: #e6d9f2;
          --metric-background: linear-gradient(120deg, #fffefe, #f8f2ff);
        }

        .dashboard-overview-card--blue {
          --metric-accent: #1971d4;
          --metric-icon-background: #dcecff;
          --metric-border: #d2e0ef;
          --metric-background: linear-gradient(120deg, #fcfeff, #eff7ff);
        }

        .dashboard-overview-card--rose {
          --metric-accent: #d8455f;
          --metric-icon-background: #ffe2e8;
          --metric-border: #f2d3da;
          --metric-background: linear-gradient(120deg, #fffafb, #fff0f3);
        }

        .dashboard-primary-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.45fr) minmax(280px, 1fr) minmax(220px, 0.82fr);
          gap: 10px;
          align-items: stretch;
        }

        .dashboard-secondary-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.35fr) minmax(220px, 0.82fr) minmax(300px, 1.08fr);
          gap: 10px;
          align-items: stretch;
        }

        .dashboard-panel {
          display: flex;
          min-width: 0;
          min-height: 210px;
          flex-direction: column;
          padding: 13px;
          border: 1px solid #e4e9e3;
          border-radius: 14px;
          background: linear-gradient(145deg, #fff, #fcfdfb);
          box-shadow: 0 3px 12px rgba(24, 55, 39, 0.035);
        }

        .dashboard-secondary-grid .dashboard-panel {
          min-height: 245px;
        }

        .dashboard-panel-heading {
          display: flex;
          min-width: 0;
          align-items: flex-start;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 8px;
        }

        .dashboard-panel-heading h2 {
          margin: 0;
          color: #1d2821;
          font-size: 14px;
          font-weight: 750;
        }

        .dashboard-panel-heading p {
          margin: 3px 0 0;
          color: #79857c;
          font-size: 10px;
          line-height: 1.35;
        }

        .dashboard-range-select {
          min-width: 100px;
          height: 30px;
          padding: 0 8px;
          border: 1px solid #dfe5df;
          border-radius: 8px;
          color: #36453a;
          background: #fff;
          font: inherit;
          font-size: 10px;
        }

        .dashboard-chart {
          width: 100%;
          min-width: 0;
          flex: 1 1 auto;
        }

        .dashboard-trend-chart {
          height: 150px;
          min-height: 150px;
          flex: 0 0 150px;
        }

        .dashboard-chart-empty {
          display: grid;
          min-height: 140px;
          flex: 1;
          place-items: center;
          color: #8a968c;
          font-size: 11px;
          text-align: center;
        }

        .dashboard-category-content {
          display: grid;
          min-height: 150px;
          flex: 1;
          grid-template-columns: minmax(120px, 1fr) minmax(100px, 1fr);
          align-items: center;
          gap: 6px;
        }

        .dashboard-donut-chart {
          position: relative;
          width: 100%;
          height: 150px;
        }

        .dashboard-donut-center {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          pointer-events: none;
        }

        .dashboard-donut-center strong {
          max-width: 88%;
          color: #1c2a21;
          font-size: 13px;
          text-align: center;
        }

        .dashboard-donut-center span {
          margin-top: 2px;
          color: #77837a;
          font-size: 9px;
        }

        .dashboard-category-legend {
          display: grid;
          gap: 9px;
        }

        .dashboard-category-legend-row {
          display: grid;
          grid-template-columns: 9px minmax(0, 1fr) auto;
          align-items: center;
          gap: 6px;
          color: #39463d;
          font-size: 10px;
        }

        .dashboard-legend-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
        }

        .dashboard-category-name {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-category-legend-row strong {
          color: #2a362d;
          font-size: 10px;
        }

        .dashboard-flow-list {
          display: grid;
          gap: 8px;
          margin-top: 5px;
        }

        .dashboard-flow-row {
          display: grid;
          min-height: 36px;
          grid-template-columns: 28px minmax(0, 1fr) auto;
          align-items: center;
          gap: 8px;
          padding: 5px 8px;
          border-radius: 9px;
          color: #28382f;
          font-size: 10px;
          font-weight: 650;
        }

        .dashboard-flow-row--0 { background: #fff8eb; }
        .dashboard-flow-row--1 { background: #edf5ff; }
        .dashboard-flow-row--2 { background: #eef8ee; }
        .dashboard-flow-row--3 { background: #f7efff; }

        .dashboard-flow-icon {
          display: grid;
          width: 26px;
          height: 26px;
          place-items: center;
          border-radius: 8px;
          color: #2c7743;
          background: rgba(255, 255, 255, 0.75);
        }

        .dashboard-flow-row strong {
          color: #202c24;
          font-size: 13px;
        }

        .dashboard-finance-chart {
          height: 165px;
          min-height: 165px;
          flex: 0 0 165px;
        }

        .dashboard-finance-legend {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 18px;
          margin-top: 5px;
          color: #4a574d;
          font-size: 10px;
        }

        .dashboard-finance-legend span {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .dashboard-finance-swatch {
          width: 9px;
          height: 9px;
          border-radius: 2px;
        }

        .dashboard-finance-swatch--sales { background: #087d32; }
        .dashboard-finance-swatch--payouts { background: #91d36f; }

        .dashboard-inline-error {
          margin: 0 0 8px;
          color: #a63d38;
          font-size: 10px;
        }

        .dashboard-top-products {
          display: grid;
          gap: 2px;
        }

        .dashboard-top-product {
          display: grid;
          min-width: 0;
          min-height: 36px;
          grid-template-columns: 18px 30px minmax(0, 1fr) auto;
          align-items: center;
          gap: 6px;
          padding: 3px 0;
          border-bottom: 1px solid #eff2ee;
        }

        .dashboard-top-product:last-child {
          border-bottom: 0;
        }

        .dashboard-product-rank {
          color: #87958a;
          font-size: 9px;
          text-align: center;
        }

        .dashboard-product-icon {
          display: grid;
          width: 28px;
          height: 28px;
          overflow: hidden;
          place-items: center;
          border-radius: 8px;
          color: #49804f;
          background: #eff7ea;
        }

        .dashboard-product-icon img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .dashboard-top-product > strong {
          overflow: hidden;
          color: #2b382f;
          font-size: 10px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-product-sold {
          padding: 4px 6px;
          border-radius: 6px;
          color: #326c3a;
          background: #edf7e9;
          font-size: 9px;
          font-weight: 700;
          white-space: nowrap;
        }

        .dashboard-view-all {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 4px;
          color: #26753d;
          font-size: 10px;
          font-weight: 700;
          text-decoration: none;
        }

        .dashboard-recent-table-scroll {
          min-width: 0;
          flex: 1;
          overflow: auto;
        }

        .dashboard-recent-table {
          width: 100%;
          min-width: 330px;
          border-collapse: collapse;
          table-layout: fixed;
          font-size: 9px;
        }

        .dashboard-recent-table th {
          padding: 7px 5px;
          color: #435347;
          background: #f1f7ed;
          font-size: 8px;
          text-align: left;
          text-transform: uppercase;
        }

        .dashboard-recent-table td {
          max-width: 0;
          padding: 8px 5px;
          overflow: hidden;
          border-bottom: 1px solid #edf1ec;
          color: #344238;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-recent-table th:nth-child(1),
        .dashboard-recent-table td:nth-child(1) { width: 31%; }
        .dashboard-recent-table th:nth-child(2),
        .dashboard-recent-table td:nth-child(2) { width: 25%; }
        .dashboard-recent-table th:nth-child(3),
        .dashboard-recent-table td:nth-child(3) { width: 22%; }
        .dashboard-recent-table th:nth-child(4),
        .dashboard-recent-table td:nth-child(4) { width: 22%; }

        .dashboard-order-status {
          display: inline-block;
          max-width: 100%;
          padding: 4px 6px;
          overflow: hidden;
          border-radius: 999px;
          color: #425047;
          background: #f0f3ef;
          font-size: 8px;
          text-overflow: ellipsis;
          vertical-align: middle;
        }

        .dashboard-order-status--delivered,
        .dashboard-order-status--paid {
          color: #17653b;
          background: #e8f5ed;
        }

        .dashboard-order-status--processing,
        .dashboard-order-status--out-for-delivery,
        .dashboard-order-status--shipped {
          color: #1c5db4;
          background: #eaf3ff;
        }

        .dashboard-order-status--cancelled,
        .dashboard-order-status--returned {
          color: #a53535;
          background: #fff0f0;
        }

        @media (max-width: 1100px) {
          .dashboard-primary-grid {
            grid-template-columns: minmax(0, 1.4fr) minmax(260px, 1fr);
          }

          .dashboard-flow-panel {
            grid-column: 1 / -1;
            min-height: 140px;
          }

          .dashboard-flow-list {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }

          .dashboard-secondary-grid {
            grid-template-columns: minmax(0, 1.2fr) minmax(220px, 0.9fr);
          }

          .dashboard-recent-panel {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 760px) {
          .dashboard-overview-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .dashboard-primary-grid,
          .dashboard-secondary-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .dashboard-flow-panel,
          .dashboard-recent-panel {
            grid-column: auto;
          }

          .dashboard-flow-list {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 430px) {
          .dashboard-overview-grid {
            gap: 7px;
          }

          .dashboard-overview-card {
            min-height: 72px;
            gap: 7px;
            padding: 9px;
          }

          .dashboard-overview-icon {
            flex-basis: 31px;
            width: 31px;
            height: 31px;
          }

          .dashboard-overview-copy > span {
            font-size: 9px;
          }

          .dashboard-overview-copy > strong {
            font-size: 16px;
          }

          .dashboard-panel {
            padding: 10px;
          }

          .dashboard-category-content {
            grid-template-columns: minmax(110px, 1fr) minmax(100px, 1fr);
          }

          .dashboard-panel-heading h2 {
            font-size: 13px;
          }
        }
      `}</style>
    </section>
  );
}
