
import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Hourglass,
  Package,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  getReturnRequests,
  updateReturnRequestStatus,
} from '../services/adminService.js';
import AdminTableWrapper from '../components/AdminTableWrapper.jsx';

const statuses = [
  'requested',
  'under_review',
  'approved',
  'rejected',
  'pickup_scheduled',
  'item_received',
  'replacement_processing',
  'refund_processing',
  'completed',
  'cancelled',
];

const allowedTransitions = {
  requested: ['under_review', 'approved', 'rejected', 'cancelled'],
  under_review: ['approved', 'rejected', 'cancelled'],
  approved: ['cancelled'],
  pickup_scheduled: ['cancelled'],
  item_received: [],
  replacement_processing: [],
  refund_processing: ['completed'],
  rejected: [],
  completed: [],
  cancelled: [],
};

function formatStatus(status = '') {
  if (status === 'replacement_processing') {
    return 'Exchange Processing';
  }

  return status
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function formatRequestType(requestType) {
  return requestType === 'replacement' ? 'Exchange' : 'Return';
}

function getReturnId(item) {
  return item.id ?? item.return_id ?? item.return_request_id;
}

function getCustomer(item) {
  return (
    item.customer_name ??
    item.customer?.full_name ??
    item.customer?.name ??
    item.customer_email ??
    item.user_email ??
    '—'
  );
}

function getCustomerId(item) {
  return item.customer_id ?? item.customer?.id ?? '—';
}

function getProductName(item) {
  return (
    item.product_name ??
    item.product?.name ??
    item.order_item?.product_name ??
    'Product details unavailable'
  );
}

function getProductImage(item) {
  return (
    item.product_image_url ??
    item.product?.image_url ??
    item.order_item?.image_url ??
    item.image_url ??
    ''
  );
}

function getOrderId(item) {
  return item.order_id ?? item.order?.id ?? '—';
}

function getOrderDisplay(item) {
  return (
    item.order_number ??
    item.order?.order_number ??
    getOrderId(item)
  );
}

function getReturnReason(item) {
  return (
    item.reason ??
    item.return_reason ??
    item.description ??
    '—'
  );
}

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function escapeCsv(value) {
  const text = String(value ?? '');
  const safeText = /^[\t\r ]*[=+\-@]/.test(text)
    ? `'${text}`
    : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

function formatPrice(value) {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  const amount = Number(value);
  return Number.isFinite(amount)
    ? `₹${amount.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : '—';
}

function ReturnDetailsModal({ item, onClose }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const orderItem = item.order_item || {};
  const product = item.product || {};
  const imageUrl = getProductImage(item);
  const unitPrice = orderItem.unit_price ?? item.unit_price;
  const totalPrice =
    orderItem.total_price ??
    item.total_price ??
    (unitPrice != null && item.requested_quantity != null
      ? Number(unitPrice) * Number(item.requested_quantity)
      : null);
  const quantity =
    item.requested_quantity ??
    item.quantity ??
    orderItem.quantity ??
    '—';

  return (
    <div
      className="return-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="return-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="return-detail-title"
      >
        <header className="return-detail-header">
          <div>
            <span>Return / exchange request</span>
            <h2 id="return-detail-title">Request details</h2>
          </div>
          <button
            type="button"
            className="return-detail-close"
            onClick={onClose}
            aria-label="Close return details"
          >
            <X size={18} />
          </button>
        </header>

        <div className="return-detail-body">
          <div className="return-detail-product">
            {imageUrl ? (
              <img src={imageUrl} alt={getProductName(item)} />
            ) : (
              <div className="return-detail-product-placeholder">
                <Package size={28} />
              </div>
            )}
            <div>
              <span>Product</span>
              <strong>{getProductName(item)}</strong>
              {orderItem.variant_name && (
                <small>{orderItem.variant_name}</small>
              )}
            </div>
          </div>

          <dl className="return-detail-grid">
            <div>
              <dt>Order ID</dt>
              <dd>{getOrderId(item)}</dd>
            </div>
            <div>
              <dt>Order number</dt>
              <dd>{getOrderDisplay(item)}</dd>
            </div>
            {item.order?.coupon_code && (
              <div>
                <dt>Coupon</dt>
                <dd>
                  {item.order.coupon_code}
                  {Number(item.order.discount) > 0 &&
                    ` · ${formatPrice(item.order.discount)} off`}
                </dd>
              </div>
            )}
            <div>
              <dt>Return ID</dt>
              <dd>{getReturnId(item) || '—'}</dd>
            </div>
            <div>
              <dt>Customer name</dt>
              <dd>{getCustomer(item)}</dd>
            </div>
            <div>
              <dt>Customer ID</dt>
              <dd>{getCustomerId(item)}</dd>
            </div>
            <div>
              <dt>Unit price</dt>
              <dd>{formatPrice(unitPrice)}</dd>
            </div>
            <div>
              <dt>Total price</dt>
              <dd>{formatPrice(totalPrice)}</dd>
            </div>
            <div>
              <dt>Quantity</dt>
              <dd>{quantity}</dd>
            </div>
            <div>
              <dt>Request type</dt>
              <dd>{formatRequestType(item.request_type)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{formatStatus(item.status || 'requested')}</dd>
            </div>
            <div className="return-detail-reason">
              <dt>Reason</dt>
              <dd>{getReturnReason(item)}</dd>
            </div>
            {item.description && item.description !== item.reason && (
              <div className="return-detail-reason">
                <dt>Additional details</dt>
                <dd>{item.description}</dd>
              </div>
            )}
            {product.id && (
              <div>
                <dt>Product ID</dt>
                <dd>{product.id}</dd>
              </div>
            )}
          </dl>
        </div>
      </section>
    </div>
  );
}

export default function Returns() {
  const [items, setItems] = useState([]);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [status, setStatus] = useState('');
  const [updateStatusFilter, setUpdateStatusFilter] = useState('');
  const [dateRange, setDateRange] = useState('all');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [reload, setReload] = useState(0);
  const [draftStatuses, setDraftStatuses] = useState({});
  const [updatingId, setUpdatingId] = useState('');

  useEffect(() => {
    let active = true;

    async function loadReturns() {
      setLoading(true);
      setError('');
      setSuccess('');

      try {
        const firstPage = await getReturnRequests({
          limit: 100,
          offset: 0,
        });
        const firstRows = Array.isArray(firstPage)
          ? firstPage
          : firstPage?.items ?? firstPage?.data?.items ?? [];
        const resultTotal = Number(
          firstPage?.total ??
            firstPage?.data?.total ??
            firstRows.length
        );
        const offsets = [];

        for (let nextOffset = 100; nextOffset < resultTotal; nextOffset += 100) {
          offsets.push(nextOffset);
        }

        const remainingPages = await Promise.all(
          offsets.map((nextOffset) =>
            getReturnRequests({ limit: 100, offset: nextOffset })
          )
        );
        const rows = [
          ...firstRows,
          ...remainingPages.flatMap((page) =>
            Array.isArray(page)
              ? page
              : page?.items ?? page?.data?.items ?? []
          ),
        ];

        if (!active) return;

        setItems(rows);
        setTotal(resultTotal);
        setCurrentPage(0);
        const requestSummary =
          firstPage?.summary ?? firstPage?.data?.summary;
        if (
          requestSummary &&
          ['returns', 'exchanges', 'pending'].every((key) =>
            Number.isInteger(requestSummary[key])
          )
        ) {
          setSummary(requestSummary);
          setSummaryError('');
        } else {
          setSummary(null);
          setSummaryError('Request totals are unavailable.');
        }
        setDraftStatuses({});
      } catch (requestError) {
        if (active) {
          setError(
            requestError.message || 'Unable to load return requests.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadReturns();

    return () => {
      active = false;
    };
  }, [reload]);

  const filteredItems = items.filter((item) => {
    const returnId = getReturnId(item);
    const currentStatus = item.status ?? 'requested';
    const nextStatus =
      draftStatuses[returnId] ?? currentStatus;

    if (status && currentStatus !== status) return false;
    if (updateStatusFilter && nextStatus !== updateStatusFilter) {
      return false;
    }

    if (dateRange !== 'all') {
      const requestTime = new Date(item.created_at || '').getTime();
      const rangeDays = Number(dateRange);
      if (
        !Number.isFinite(requestTime) ||
        requestTime < Date.now() - rangeDays * 24 * 60 * 60 * 1000
      ) {
        return false;
      }
    }

    const query = search.trim().toLowerCase();
    if (!query) return true;

    return [
      getProductName(item),
      getOrderDisplay(item),
      getOrderId(item),
      returnId,
      getCustomer(item),
      getReturnReason(item),
      formatRequestType(item.request_type),
      formatStatus(currentStatus),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  const pageCount = Math.max(
    1,
    Math.ceil(filteredItems.length / pageSize)
  );
  const visiblePage = Math.min(currentPage, pageCount - 1);
  const pageItems = filteredItems.slice(
    visiblePage * pageSize,
    (visiblePage + 1) * pageSize
  );

  function exportRequests() {
    const columns = [
      ['Product', getProductName],
      ['Request Type', (item) => formatRequestType(item.request_type)],
      ['Order ID', getOrderDisplay],
      ['Return ID', getReturnId],
      ['Customer', getCustomer],
      ['Current Status', (item) => formatStatus(item.status || 'requested')],
      ['Request Date', (item) => formatDate(item.created_at)],
      ['Reason', getReturnReason],
    ];
    const csv = [
      columns.map(([label]) => escapeCsv(label)).join(','),
      ...filteredItems.map((item) =>
        columns
          .map(([, getValue]) => escapeCsv(getValue(item)))
          .join(',')
      ),
    ].join('\r\n');
    const url = URL.createObjectURL(
      new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aumveda-return-requests.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function saveStatus(item) {
    const returnId = getReturnId(item);
    const currentStatus = item.status ?? 'requested';
    const nextStatus = draftStatuses[returnId] ?? currentStatus;
    const retryVendorNotification =
      currentStatus === 'approved' && nextStatus === 'approved';

    if (!returnId) {
      setError('This return request does not contain an ID.');
      return;
    }

    if (
      !retryVendorNotification &&
      !allowedTransitions[currentStatus]?.includes(nextStatus)
    ) {
      setError('This status change is not allowed.');
      return;
    }

    if (updatingId) return;

    setUpdatingId(returnId);
    setError('');
    setSuccess('');

    try {
      await updateReturnRequestStatus(returnId, nextStatus);
      setSuccess(
        retryVendorNotification
          ? 'Vendor notification is up to date.'
          : `Request status updated to ${formatStatus(nextStatus)}.`
      );
      setReload((current) => current + 1);
    } catch (requestError) {
      setError(
        requestError.message || 'Unable to update the return status.'
      );
    } finally {
      setUpdatingId('');
    }
  }

  return (
    <section className="module-page returns-page">
      <style>{`
        .returns-page {
          gap: 10px;
          margin-top: -12px;
          color: #23392c;
        }

        .returns-hero {
          position: relative;
          display: flex;
          min-height: 74px;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          overflow: hidden;
          padding: 10px 20px;
          border: 1px solid #dfead6;
          border-radius: 14px;
          background:
            radial-gradient(ellipse at 68% 115%, rgba(196, 228, 158, 0.6), transparent 38%),
            linear-gradient(105deg, #f3f8e9 0%, #fbfff6 50%, #e5f1d7 100%);
          box-shadow: 0 3px 12px rgba(34, 76, 43, 0.06);
        }

        .returns-hero-copy,
        .returns-hero-actions {
          position: relative;
          z-index: 1;
        }

        .returns-hero-copy {
          min-width: 0;
        }

        .returns-hero-eyebrow {
          display: block;
          margin-bottom: 3px;
          color: #345b37;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.08em;
        }

        .returns-hero-copy h2 {
          margin: 0;
          color: #173e2c;
          font-family: Georgia, "Times New Roman", serif;
          font-size: 19px;
          line-height: 1.15;
        }

        .returns-hero-copy p {
          margin: 4px 0 0;
          color: #39483c;
          font-size: 10px;
        }

        .returns-hero-art {
          position: absolute;
          top: 50%;
          right: 24%;
          display: flex;
          align-items: center;
          gap: 7px;
          color: #4a852f;
          opacity: 0.85;
          transform: translateY(-50%);
        }

        .returns-hero-art > svg:first-child {
          width: 43px;
          height: 43px;
          transform: rotate(-24deg);
        }

        .returns-hero-art > svg:last-child {
          width: 35px;
          height: 35px;
          color: #567d31;
        }

        .returns-hero-actions {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 8px;
        }

        .returns-request-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 11px;
          border: 1px solid #d8e9d1;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.88);
          color: #274c32;
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }

        .returns-request-badge span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #188332;
        }

        .returns-refresh-button,
        .returns-export-button,
        .returns-save-button {
          display: inline-flex;
          min-height: 32px;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 0 12px;
          border: 1px solid #0e5a2c;
          border-radius: 999px;
          background: #075d2b;
          color: #fff;
          font-size: 10px;
          font-weight: 650;
          white-space: nowrap;
          cursor: pointer;
        }

        .returns-refresh-button:hover:not(:disabled),
        .returns-export-button:hover:not(:disabled),
        .returns-save-button:hover:not(:disabled) {
          background: #064b25;
        }

        .returns-refresh-button:disabled,
        .returns-save-button:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .return-stat-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 9px;
        }

        .return-stat-card {
          display: flex;
          min-height: 56px;
          align-items: center;
          gap: 11px;
          padding: 8px 12px;
          border: 1px solid #e3ebe2;
          border-radius: 13px;
          background: #fff;
          box-shadow: 0 2px 8px rgba(20, 63, 44, 0.035);
        }

        .return-stat-card.returns {
          background: linear-gradient(115deg, #f8fff8, #e4faeb);
          border-color: #d7eddf;
        }

        .return-stat-card.exchanges {
          background: linear-gradient(115deg, #f7fcff, #e6f4fb);
          border-color: #d9eaf4;
        }

        .return-stat-card.pending {
          background: linear-gradient(115deg, #fffdf7, #fff1d9);
          border-color: #f0e2c7;
        }

        .return-stat-icon {
          display: grid;
          width: 39px;
          height: 39px;
          flex: 0 0 39px;
          place-items: center;
          border-radius: 50%;
        }

        .returns .return-stat-icon {
          background: #d2f3df;
          color: #187844;
        }

        .exchanges .return-stat-icon {
          background: #d4effc;
          color: #1673bd;
        }

        .pending .return-stat-icon {
          background: #ffefce;
          color: #d58a14;
        }

        .return-stat-label {
          color: #37463a;
          font-size: 10px;
          font-weight: 650;
        }

        .return-stat-value {
          margin-top: 2px;
          color: #1c2d22;
          font-size: 20px;
          font-weight: 700;
          line-height: 1;
        }

        .returns-filterbar {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          padding: 1px 0;
        }

        .returns-search,
        .returns-filter {
          display: flex;
          min-height: 32px;
          align-items: center;
          gap: 7px;
          box-sizing: border-box;
          padding: 0 9px;
          border: 1px solid #e2e7e1;
          border-radius: 999px;
          background: #fff;
          color: #526457;
          box-shadow: 0 2px 5px rgba(29, 65, 43, 0.04);
          font-size: 9px;
          white-space: nowrap;
        }

        .returns-search {
          flex: 1 1 240px;
          min-width: 180px;
        }

        .returns-search input {
          width: 100%;
          min-width: 0;
          padding: 6px 0;
          border: 0;
          outline: 0;
          background: transparent;
          color: #344438;
          font: inherit;
        }

        .returns-filter select {
          max-width: 116px;
          padding: 5px 0;
          border: 0;
          outline: 0;
          background: transparent;
          color: #37483b;
          font: inherit;
          cursor: pointer;
        }

        .returns-export-button {
          min-height: 32px;
          border-color: #d5e5d3;
          background: #fff;
          color: #244b30;
        }

        .returns-export-button:hover:not(:disabled) {
          background: #edf6e9;
        }

        .returns-table-card {
          overflow: hidden;
        }

        .returns-page .data-table {
          min-width: 0;
          table-layout: fixed;
        }

        .returns-page .data-table th,
        .returns-page .data-table td {
          padding: 7px 8px;
          vertical-align: middle;
        }

        .returns-page .data-table thead th {
          background: #edf6e8;
          color: #263b2b;
          font-size: 9px;
          font-weight: 750;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .returns-page .return-product-heading,
        .returns-page .return-product-cell {
          width: 15%;
          min-width: 0;
        }

        .returns-page .return-order-heading,
        .returns-page .return-order-cell {
          width: 14%;
          min-width: 0;
        }

        .returns-page .return-id-heading,
        .returns-page .return-id-cell {
          width: 14%;
          min-width: 0;
        }

        .returns-page .return-customer-heading,
        .returns-page .return-customer-cell {
          width: 8%;
          min-width: 0;
        }

        .returns-page .return-current-status-heading,
        .returns-page .return-current-status-cell {
          width: 12%;
          min-width: 0;
        }

        .returns-page .return-update-status-heading,
        .returns-page .return-update-status-cell {
          width: 17%;
          min-width: 0;
        }

        .returns-page .return-request-type-heading,
        .returns-page .return-request-type-cell {
          width: 9%;
        }

        .returns-page .return-action-heading,
        .returns-page .return-action-cell {
          width: 11%;
          min-width: 0;
        }

        .returns-page .return-order-cell,
        .returns-page .return-id-cell {
          color: #59685d !important;
          font-size: 9px !important;
          overflow-wrap: anywhere;
          word-break: break-word;
        }

        .returns-page .return-product-summary {
          gap: 7px;
        }

        .returns-page .return-product-image,
        .returns-page .return-product-image-fallback {
          width: 31px;
          height: 31px;
          flex-basis: 31px;
          border-radius: 6px;
        }

        .returns-page .return-product-cell strong,
        .returns-page .return-customer-cell strong {
          font-size: 10px;
          line-height: 1.25;
        }

        .returns-page .return-type-pill {
          padding: 4px 8px;
          font-size: 9px;
        }

        .returns-page .return-status-pill {
          padding: 4px 8px !important;
          font-size: 9px !important;
        }

        .returns-page .return-status-select {
          width: 100%;
          min-width: 0;
          min-height: 29px;
          padding: 4px 6px;
          border: 1px solid #e2e6e1;
          border-radius: 999px;
          background: #fff;
          color: #37483b;
          font-size: 9px;
        }

        .returns-page .return-save-button {
          width: 100%;
          min-height: 30px;
          padding: 0 6px;
          font-size: 9px;
        }

        .returns-page .returns-empty {
          padding: 32px 16px;
          color: #69776d;
          font-size: 12px;
          text-align: center;
        }

        .returns-page .returns-message {
          padding: 8px 12px;
          border-radius: 8px;
          font-size: 11px;
        }

        .returns-page .returns-error {
          color: #a3332a;
          background: #fdf1f0;
        }

        .returns-page .returns-success {
          color: #365b35;
          background: #f0f6eb;
        }

        .returns-pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 12px;
          border-top: 1px solid #edf0eb;
          color: #536157;
          font-size: 10px;
        }

        .returns-pagination-controls,
        .returns-page-size {
          display: flex;
          align-items: center;
          gap: 7px;
        }

        .returns-pagination button,
        .returns-page-size select {
          min-height: 28px;
          padding: 3px 8px;
          border: 1px solid #e1e6e0;
          border-radius: 7px;
          background: #fff;
          color: #334639;
          font: inherit;
        }

        .returns-pagination button:disabled {
          color: #a8b0a9;
          cursor: not-allowed;
        }

        .returns-pagination .current-page {
          border-color: #0c6330;
          background: #0c6330;
          color: #fff;
        }

        @media (max-width: 860px) {
          .returns-hero-art {
            right: 30%;
            opacity: 0.25;
          }

          .returns-filterbar {
            align-items: stretch;
          }

          .returns-search {
            flex-basis: 100%;
          }
        }

        @media (max-width: 620px) {
          .returns-hero {
            align-items: flex-start;
            flex-direction: column;
            gap: 8px;
            padding: 13px;
          }

          .returns-hero-actions {
            width: 100%;
            justify-content: space-between;
          }

          .returns-hero-art {
            display: none;
          }

          .return-stat-grid {
            gap: 6px;
          }

          .return-stat-card {
            min-height: 50px;
            gap: 6px;
            padding: 6px;
          }

          .return-stat-icon {
            width: 30px;
            height: 30px;
            flex-basis: 30px;
          }

          .return-stat-label {
            font-size: 8px;
          }

          .return-stat-value {
            font-size: 17px;
          }

          .returns-filterbar {
            gap: 6px;
          }

          .returns-filter {
            flex: 1 1 45%;
            justify-content: space-between;
          }

          .returns-pagination {
            align-items: flex-start;
            flex-direction: column;
          }

          .returns-pagination-controls {
            width: 100%;
            justify-content: space-between;
          }
        }
      `}</style>

      <div className="returns-hero">
        <div className="returns-hero-copy">
          <span className="returns-hero-eyebrow">AUMVEDA REVERSE LOGISTICS</span>
          <h2>Returns, Exchanges &amp; Refunds</h2>
          <p>Manage product returns, exchange requests and refund processing.</p>
        </div>
        <div className="returns-hero-art" aria-hidden="true">
          <RotateCcw />
          <ArrowLeftRight />
        </div>
        <div className="returns-hero-actions">
          <span className="returns-request-badge">
            <span />
            {total} Requests
          </span>
          <button
            type="button"
            className="returns-refresh-button"
            onClick={() => setReload((current) => current + 1)}
            disabled={loading}
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>
      </div>

      <div className="return-stat-grid">
        <div className="return-stat-card returns">
          <span className="return-stat-icon"><RotateCcw size={21} /></span>
          <div>
            <div className="return-stat-label">Returns</div>
            <div className="return-stat-value">{summary?.returns ?? '—'}</div>
          </div>
        </div>
        <div className="return-stat-card exchanges">
          <span className="return-stat-icon"><ArrowLeftRight size={21} /></span>
          <div>
            <div className="return-stat-label">Exchanges</div>
            <div className="return-stat-value">{summary?.exchanges ?? '—'}</div>
          </div>
        </div>
        <div className="return-stat-card pending">
          <span className="return-stat-icon"><Hourglass size={21} /></span>
          <div>
            <div className="return-stat-label">Pending Requests</div>
            <div className="return-stat-value">{summary?.pending ?? '—'}</div>
          </div>
        </div>
      </div>

      {summaryError && (
        <div className="returns-message returns-error" role="alert">
          {summaryError}
        </div>
      )}

      <div className="returns-filterbar">
        <label className="returns-search">
          <Search size={14} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(0);
            }}
            placeholder="Search by product, order ID, return ID or customer…"
            aria-label="Search return requests"
          />
        </label>
        <label className="returns-filter">
          <CalendarDays size={13} aria-hidden="true" />
          <span>Request Date:</span>
          <select
            value={dateRange}
            aria-label="Filter return requests by date"
            onChange={(event) => {
              setDateRange(event.target.value);
              setCurrentPage(0);
            }}
          >
            <option value="all">All Time</option>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
          </select>
        </label>
        <label className="returns-filter">
          <span>Status:</span>
          <select
            value={status}
            aria-label="Filter return requests by current status"
            onChange={(event) => {
              setStatus(event.target.value);
              setCurrentPage(0);
            }}
          >
            <option value="">All Statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {formatStatus(value)}
              </option>
            ))}
          </select>
        </label>
        <label className="returns-filter">
          <span>Update Status:</span>
          <select
            value={updateStatusFilter}
            aria-label="Filter return requests by selected update status"
            onChange={(event) => {
              setUpdateStatusFilter(event.target.value);
              setCurrentPage(0);
            }}
          >
            <option value="">All</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {formatStatus(value)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="returns-export-button"
          onClick={exportRequests}
          disabled={filteredItems.length === 0}
        >
          <Download size={13} />
          Export
        </button>
      </div>

      <div className="module-card returns-table-card">

        {error && (
          <div className="returns-message returns-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="returns-message returns-success" role="status">
            {success}
          </div>
        )}

        {loading ? (
          <div className="loading-state">Loading return requests…</div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            {status
              ? `No return requests found with status "${formatStatus(status)}".`
              : 'No return requests found.'}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="returns-empty">
            No return requests match the selected filters.
          </div>
        ) : (
          <AdminTableWrapper className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="return-product-heading">Product</th>
                  <th className="return-request-type-heading">Request Type</th>
                  <th className="return-order-heading">Order ID</th>
                  <th className="return-id-heading">Return ID</th>
                  <th className="return-customer-heading">Customer</th>
                  <th className="return-current-status-heading">Current Status</th>
                  <th className="return-update-status-heading">Update Status</th>
                  <th className="return-action-heading">Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((item, index) => {
                  const returnId = getReturnId(item);
                  const currentStatus = item.status ?? 'requested';
                  const requestType =
                    item.request_type === 'replacement'
                      ? 'exchange'
                      : 'return';
                  const nextStatuses = [
                    ...(allowedTransitions[currentStatus] ?? []),
                  ];
                  if (
                    currentStatus === 'item_received' &&
                    item.request_type !== 'replacement'
                  ) {
                    nextStatuses.push('refund_processing');
                  }
                  const draftStatus =
                    draftStatuses[returnId] ?? currentStatus;
                  const isUpdating = updatingId === returnId;

                  return (
                    <tr
                      key={returnId ?? index}
                      className="return-row-clickable"
                      tabIndex={0}
                      onClick={() => setSelectedReturn(item)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedReturn(item);
                        }
                      }}
                      aria-label={`View ${formatRequestType(item.request_type).toLowerCase()} details for ${getProductName(item)}`}
                    >
                      <td className="return-product-cell admin-name-cell">
                        <div className="return-product-summary">
                          {getProductImage(item) ? (
                            <img
                              className="return-product-image"
                              src={getProductImage(item)}
                              alt=""
                              loading="lazy"
                            />
                          ) : (
                            <span className="return-product-image-fallback">
                              <Package size={18} />
                            </span>
                          )}
                          <strong title={getProductName(item)}>{getProductName(item)}</strong>
                        </div>
                      </td>
                      <td className="return-request-type-cell">
                        <span
                          className={`return-type-pill return-type-${requestType}`}
                        >
                          {formatRequestType(item.request_type)}
                        </span>
                      </td>
                      <td className="return-order-cell admin-id-cell" title={getOrderDisplay(item)}>
                        {getOrderDisplay(item)}
                      </td>
                      <td className="return-id-cell admin-id-cell" title={returnId ?? ''}>
                        {returnId ?? '—'}
                      </td>
                      <td className="return-customer-cell admin-name-cell">
                        <strong title={getCustomer(item)}>{getCustomer(item)}</strong>
                      </td>
                      <td className="return-current-status-cell admin-status-cell">
                        <span className={`return-status-pill return-status-${currentStatus}`}>
                          {formatStatus(currentStatus)}
                        </span>
                      </td>
                      <td
                        className="return-update-status-cell admin-status-cell"
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <select
                          className="return-status-select"
                          aria-label={`New status for return ${returnId}`}
                          value={draftStatus}
                          disabled={isUpdating || nextStatuses.length === 0}
                          onChange={(event) =>
                            setDraftStatuses((current) => ({
                              ...current,
                              [returnId]: event.target.value,
                            }))
                          }
                        >
                          <option value={currentStatus}>
                            {formatStatus(currentStatus)} (current)
                          </option>
                          {nextStatuses.map((nextStatus) => (
                            <option key={nextStatus} value={nextStatus}>
                              {formatStatus(nextStatus)}
                            </option>
                          ))}
                        </select>
                        {nextStatuses.length === 0 && (
                          <div style={{ marginTop: 5, color: '#77747a', fontSize: 10 }}>
                            No further transitions
                          </div>
                        )}
                      </td>
                      <td
                        className="return-action-cell admin-actions-cell"
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="returns-save-button"
                          disabled={
                            isUpdating ||
                            nextStatuses.length === 0 ||
                            (draftStatus === currentStatus &&
                              currentStatus !== 'approved')
                          }
                          onClick={() => saveStatus(item)}
                        >
                          {currentStatus === 'approved' &&
                          draftStatus === 'approved' ? (
                            <Bell size={12} />
                          ) : (
                            <Save size={12} />
                          )}
                          {isUpdating
                            ? 'Saving…'
                            : currentStatus === 'approved' &&
                                draftStatus === 'approved'
                              ? 'Notify Vendor'
                              : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableWrapper>
        )}

        <div className="returns-pagination">
          <span>
            Showing{' '}
            <strong>
              {filteredItems.length === 0
                ? 0
                : visiblePage * pageSize + 1}
              –
              {Math.min((visiblePage + 1) * pageSize, filteredItems.length)}
            </strong>{' '}
            of <strong>{filteredItems.length}</strong> requests
          </span>
          <label className="returns-page-size">
            Rows per page:
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setCurrentPage(0);
              }}
              aria-label="Rows per page"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </label>
          <div className="returns-pagination-controls">
            <button
              type="button"
              onClick={() => setCurrentPage(visiblePage - 1)}
              disabled={loading || visiblePage === 0}
            >
              <ChevronLeft size={13} />
              Previous
            </button>
            {Array.from({ length: pageCount }, (_, page) => (
              <button
                type="button"
                key={page}
                className={page === visiblePage ? 'current-page' : ''}
                onClick={() => setCurrentPage(page)}
                aria-current={page === visiblePage ? 'page' : undefined}
              >
                {page + 1}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCurrentPage(visiblePage + 1)}
              disabled={loading || visiblePage >= pageCount - 1}
            >
              Next
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {selectedReturn && (
        <ReturnDetailsModal
          item={selectedReturn}
          onClose={() => setSelectedReturn(null)}
        />
      )}
    </section>
  );
}
