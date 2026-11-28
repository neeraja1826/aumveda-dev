import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  CalendarDays,
  ClipboardList,
  Clock3,
  Coins,
  Package,
  Percent,
  Tag,
  Store,
  Wallet,
} from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { getVendorPayoutSettlement } from '../services/adminService.js';

function formatInr(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return '—';

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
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

function validateSettlement(result) {
  if (
    !result ||
    typeof result !== 'object' ||
    typeof result.vendor_name !== 'string' ||
    !Array.isArray(result.items) ||
    !result.totals ||
    typeof result.totals !== 'object'
  ) {
    throw new Error('The vendor payout detail response is invalid.');
  }

  for (const field of ['vendor_payable', 'paid', 'unpaid']) {
    if (!Number.isFinite(Number(result.totals[field]))) {
      throw new Error(`The payout total "${field}" is invalid.`);
    }
  }

  for (const item of result.items) {
    if (
      !item ||
      typeof item !== 'object' ||
      !['paid', 'unpaid'].includes(item.payout_status) ||
      !Number.isFinite(Number(item.vendor_payable))
    ) {
      throw new Error('A vendor order payout record is invalid.');
    }
  }

  if (result.record_type === 'bill') {
    if (
      !result.period_start ||
      !result.period_end ||
      !result.created_at ||
      !Number.isFinite(Number(result.gross_sales)) ||
      !Number.isFinite(Number(result.admin_commission)) ||
      !Number.isFinite(Number(result.return_adjustments))
    ) {
      throw new Error('The vendor bill details are incomplete.');
    }

    for (const item of result.items) {
      if (
        !['sale', 'return', 'exchange'].includes(item.entry_type) ||
        !Number.isFinite(Number(item.quantity)) ||
        !Number.isFinite(Number(item.unit_price)) ||
        !Number.isFinite(Number(item.total_price)) ||
        !Number.isFinite(Number(item.gross_sales)) ||
        !Number.isFinite(Number(item.admin_commission)) ||
        !Number.isFinite(Number(item.adjustment_amount))
      ) {
        throw new Error('A vendor bill line is incomplete.');
      }
    }
  }

  if (result.record_type === 'unbilled') {
    for (const field of [
      'gross_sales',
      'admin_commission',
      'return_adjustments',
    ]) {
      if (!Number.isFinite(Number(result[field]))) {
        throw new Error(`The unbilled summary "${field}" is invalid.`);
      }
    }
  }

  return result;
}

export default function VendorPayoutDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const { settlementId } = useParams();
  const [detailState, setDetailState] = useState({
    requestKey: '',
    data: null,
    error: '',
  });
  const requestKey = settlementId;

  useEffect(() => {
    let active = true;

    getVendorPayoutSettlement(settlementId)
      .then(validateSettlement)
      .then((data) => {
        if (active) {
          setDetailState({
            requestKey,
            data,
            error: '',
          });
        }
      })
      .catch((error) => {
        if (active) {
          setDetailState({
            requestKey,
            data: null,
            error: error.message || 'Unable to load vendor payout details.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [requestKey, settlementId]);

  const isCurrentSettlement =
    detailState.requestKey === requestKey;
  const detail = isCurrentSettlement ? detailState.data : null;
  const error = isCurrentSettlement ? detailState.error : '';
  const isBill = detail?.record_type === 'bill';
  const hasBillSummary =
    isBill || detail?.record_type === 'unbilled';

  return (
    <section className="module-page finance-payout-detail">
      <style>{`
        .finance-payout-detail .payout-detail-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 18px;
        }

        .finance-payout-detail .payout-vendor-banner {
          position: relative;
          display: flex;
          align-items: center;
          gap: 16px;
          min-height: 126px;
          margin-bottom: 18px;
          padding: 22px 24px;
          overflow: hidden;
          border: 1px solid #d5e4d7;
          border-radius: 16px;
          color: #173c2b;
          background: linear-gradient(110deg, #f3f8e9 0%, #e8f3d9 62%, #f7faef 100%);
          box-shadow: 0 7px 20px rgba(27, 62, 46, 0.1);
        }

        .finance-payout-detail .payout-vendor-avatar {
          position: relative;
          z-index: 1;
          display: grid;
          flex: 0 0 54px;
          width: 54px;
          height: 54px;
          place-items: center;
          border: 1px solid #d5e8c6;
          border-radius: 50%;
          color: #fff;
          background: #368b13;
        }

        .finance-payout-detail .payout-vendor-copy {
          position: relative;
          z-index: 1;
        }

        .finance-payout-detail .payout-vendor-copy > span {
          color: #647d50;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: 0.14em;
        }

        .finance-payout-detail .payout-vendor-copy h1 {
          margin: 5px 0;
          color: #172f21;
          font-size: 25px;
          line-height: 1.2;
        }

        .finance-payout-detail .payout-vendor-copy p {
          margin: 0;
          color: #52654e;
          font-size: 12px;
        }

        .finance-payout-detail .payout-detail-back {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          width: fit-content;
          min-width: 0;
          margin: 0 0 12px;
          padding: 7px 10px;
          border: 1px solid #dce8d9;
          border-radius: 9px;
          color: #145d34;
          background: #f3f8ef;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
        }

        .finance-payout-detail .payout-detail-back:hover {
          border-color: var(--brand-primary);
          background: #f5f8f3;
        }

        .finance-payout-detail .payout-detail-back:focus-visible {
          outline: 2px solid var(--brand-primary);
          outline-offset: 2px;
        }

        .finance-payout-detail .payout-record-card {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 16px;
          align-items: center;
          margin: 0 0 18px;
          padding: 17px 20px;
          border: 1px solid #e0e8dd;
          border-radius: 13px;
          background: linear-gradient(110deg, #f2f8ee 0%, #fbfdf8 76%);
          box-shadow: 0 3px 12px rgba(34, 52, 39, 0.04);
        }

        .finance-payout-detail .payout-record-field {
          display: grid;
          gap: 6px;
          min-width: 0;
        }

        .finance-payout-detail .payout-record-field > span:first-child {
          color: var(--muted);
          font-size: 11px;
          font-weight: 650;
          letter-spacing: 0.035em;
          text-transform: uppercase;
        }

        .finance-payout-detail .payout-record-field strong {
          color: var(--brand-primary);
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .finance-payout-detail .payout-record-id strong {
          font-size: 17px;
          letter-spacing: 0.01em;
        }

        .finance-payout-detail .payout-detail-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 18px;
        }

        .finance-payout-detail .payout-detail-total {
          display: flex;
          align-items: center;
          gap: 13px;
          min-width: 0;
          padding: 16px;
          border: 1px solid #dfe9dc;
          border-radius: 13px;
          background: #f7faf5;
          box-shadow: 0 3px 12px rgba(34, 52, 39, 0.035);
        }

        .finance-payout-detail .payout-detail-total-icon {
          display: grid;
          flex: 0 0 42px;
          width: 42px;
          height: 42px;
          place-items: center;
          border-radius: 12px;
          color: #286541;
          background: #e6f1e4;
        }

        .finance-payout-detail .payout-detail-total:nth-child(2) {
          border-color: #d8e6f4;
          background: linear-gradient(110deg, #f0f7ff, #e6f1ff);
        }

        .finance-payout-detail .payout-detail-total:nth-child(2) .payout-detail-total-icon {
          color: #1768da;
          background: #dcecff;
        }

        .finance-payout-detail .payout-detail-total:nth-child(3) {
          border-color: #f0e2c7;
          background: linear-gradient(110deg, #fffaf0, #fff2dd);
        }

        .finance-payout-detail .payout-detail-total:nth-child(3) .payout-detail-total-icon {
          color: #c97b00;
          background: #fff0d3;
        }

        .finance-payout-detail .payout-detail-total:nth-child(4) {
          border-color: #dcebd5;
          background: #f4f9f1;
        }

        .finance-payout-detail .payout-detail-total:nth-child(5) {
          border-color: #d8e6f4;
          background: #f0f7ff;
        }

        .finance-payout-detail .payout-detail-total:nth-child(6) {
          border-color: #f0e2c7;
          background: #fffaf0;
        }

        .finance-payout-detail .payout-detail-total > div {
          min-width: 0;
        }

        .finance-payout-detail .payout-detail-total > div > span {
          display: block;
          color: var(--muted);
          font-size: 11px;
          font-weight: 600;
        }

        .finance-payout-detail .payout-detail-total strong {
          display: block;
          margin-top: 6px;
          color: var(--brand-primary);
          font-size: 18px;
          overflow-wrap: anywhere;
        }

        .finance-payout-detail .payout-detail-total-primary {
          border-color: #c9dfcb;
          background: #f1f7f0;
        }

        .finance-payout-detail .payout-status {
          display: inline-flex;
          padding: 4px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          text-transform: capitalize;
        }

        .finance-payout-detail .payout-status-paid {
          color: #17653b;
          background: #e8f5ed;
        }

        .finance-payout-detail .payout-status-unpaid {
          color: #8a5700;
          background: #fff3d8;
        }

        .finance-payout-detail .payout-detail-error {
          padding: 14px;
          border: 1px solid #efb6b6;
          border-radius: 10px;
          color: #8b1e1e;
          background: #fff4f4;
        }

        .finance-payout-detail .payout-detail-table-scroll {
          max-height: 520px;
          overflow: auto;
          scrollbar-color: #9caf98 #edf2eb;
          scrollbar-width: thin;
        }

        .finance-payout-detail .payout-detail-table-scroll::-webkit-scrollbar {
          width: 9px;
          height: 9px;
        }

        .finance-payout-detail .payout-detail-table-scroll::-webkit-scrollbar-track {
          border-radius: 8px;
          background: #edf2eb;
        }

        .finance-payout-detail .payout-detail-table-scroll::-webkit-scrollbar-thumb {
          border: 2px solid #edf2eb;
          border-radius: 8px;
          background: #9caf98;
        }

        .finance-payout-detail .payout-detail-table {
          width: 100%;
          min-width: 1190px;
          table-layout: fixed;
          border-collapse: separate;
          border-spacing: 0;
          font-size: 12px;
        }

        .finance-payout-detail .payout-detail-table th:nth-child(1),
        .finance-payout-detail .payout-detail-table td:nth-child(1) {
          width: 19%;
          padding-right: 20px;
        }

        .finance-payout-detail .payout-detail-table th:nth-child(2),
        .finance-payout-detail .payout-detail-table td:nth-child(2) {
          width: 10%;
          padding-left: 18px;
          border-left: 1px solid #edf1eb;
        }

        .finance-payout-detail .payout-detail-table th:nth-child(3),
        .finance-payout-detail .payout-detail-table td:nth-child(3) { width: 17%; }
        .finance-payout-detail .payout-detail-table th:nth-child(4),
        .finance-payout-detail .payout-detail-table td:nth-child(4) { width: 11%; }
        .finance-payout-detail .payout-detail-table th:nth-child(5),
        .finance-payout-detail .payout-detail-table td:nth-child(5) { width: 5%; }
        .finance-payout-detail .payout-detail-table th:nth-child(6),
        .finance-payout-detail .payout-detail-table td:nth-child(6) { width: 8%; }
        .finance-payout-detail .payout-detail-table th:nth-child(7),
        .finance-payout-detail .payout-detail-table td:nth-child(7) { width: 8%; }
        .finance-payout-detail .payout-detail-table th:nth-child(8),
        .finance-payout-detail .payout-detail-table td:nth-child(8) { width: 8%; }
        .finance-payout-detail .payout-detail-table th:nth-child(9),
        .finance-payout-detail .payout-detail-table td:nth-child(9) { width: 14%; }

        .finance-payout-detail .payout-detail-table thead th {
          position: sticky;
          z-index: 2;
          top: 0;
          padding: 11px 10px;
          border-bottom: 1px solid #dce8d4;
          color: #274630;
          background: #eff7eb;
          font-size: 10px;
          letter-spacing: 0.025em;
          white-space: nowrap;
        }

        .finance-payout-detail .payout-table-heading {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .finance-payout-detail .payout-table-heading svg {
          flex: 0 0 auto;
          color: #376d45;
        }

        .finance-payout-detail .payout-detail-table thead th:last-child,
        .finance-payout-detail .payout-detail-table tbody td:last-child {
          text-align: right;
        }

        .finance-payout-detail .payout-detail-table thead th:last-child .payout-table-heading {
          justify-content: flex-end;
          width: 100%;
        }

        .finance-payout-detail .payout-detail-table tbody td {
          max-width: none;
          padding: 11px 10px;
          border-bottom: 1px solid #edf1eb;
          color: #293a2f;
          font-size: 11px;
          line-height: 1.35;
          overflow-wrap: normal;
          white-space: nowrap;
        }

        .finance-payout-detail .payout-detail-table tbody td:nth-child(5) {
          text-align: center;
        }

        .finance-payout-detail .payout-detail-table tbody td:nth-child(n + 6):nth-child(-n + 10) {
          text-align: right;
          font-variant-numeric: tabular-nums;
        }

        .finance-payout-detail .payout-detail-table tbody tr:hover {
          background: #f8fbf6;
        }

        .finance-payout-detail .payout-detail-table tfoot th,
        .finance-payout-detail .payout-detail-table tfoot td {
          padding: 13px 10px;
          border-top: 1px solid #dbe8d5;
          color: #213d2a;
          background: #f0f7ec;
          font-size: 11px;
          font-weight: 750;
        }

        .finance-payout-detail .payout-detail-table tfoot th {
          text-align: left;
        }

        .finance-payout-detail .payout-detail-table tfoot th:not(:first-child),
        .finance-payout-detail .payout-detail-table tfoot td {
          text-align: right;
        }

        .finance-payout-detail .payout-detail-table tfoot th[colspan] {
          text-align: left;
          white-space: nowrap;
        }

        .finance-payout-detail .payout-detail-table tfoot th[colspan] + th {
          white-space: nowrap;
        }

        .finance-payout-detail .payout-total-status {
          display: grid;
          justify-items: end;
          gap: 3px;
          white-space: nowrap;
        }

        .finance-payout-detail .payout-bill-table {
          width: 1635px;
          min-width: 1635px;
          table-layout: fixed;
        }

        .finance-payout-detail .payout-bill-table th,
        .finance-payout-detail .payout-bill-table td {
          padding: 12px 10px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(1),
        .finance-payout-detail .payout-bill-table td:nth-child(1) {
          width: 230px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(2),
        .finance-payout-detail .payout-bill-table td:nth-child(2) {
          width: 125px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(3),
        .finance-payout-detail .payout-bill-table td:nth-child(3) {
          width: 180px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(4),
        .finance-payout-detail .payout-bill-table td:nth-child(4) {
          width: 120px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(5),
        .finance-payout-detail .payout-bill-table td:nth-child(5) {
          width: 65px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(6),
        .finance-payout-detail .payout-bill-table td:nth-child(6),
        .finance-payout-detail .payout-bill-table th:nth-child(7),
        .finance-payout-detail .payout-bill-table td:nth-child(7),
        .finance-payout-detail .payout-bill-table th:nth-child(8),
        .finance-payout-detail .payout-bill-table td:nth-child(8) {
          width: 110px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(9),
        .finance-payout-detail .payout-bill-table td:nth-child(9),
        .finance-payout-detail .payout-bill-table th:nth-child(10),
        .finance-payout-detail .payout-bill-table td:nth-child(10) {
          width: 145px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(12),
        .finance-payout-detail .payout-bill-table td:nth-child(12) {
          width: 140px;
        }

        .finance-payout-detail .payout-bill-table td {
          overflow-wrap: normal;
          word-break: normal;
        }

        .finance-payout-detail .payout-bill-table .payout-bill-order-cell {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .finance-payout-detail .payout-bill-table .payout-bill-product-cell {
          overflow-wrap: break-word;
        }

        .finance-payout-detail .payout-bill-table .payout-bill-number-cell {
          white-space: nowrap;
        }

        @media (max-width: 600px) {
          .finance-payout-detail .payout-detail-heading {
            flex-direction: column;
          }

          .finance-payout-detail .payout-vendor-banner {
            min-height: 110px;
            padding: 18px;
          }

          .finance-payout-detail .payout-vendor-copy h1 {
            font-size: 20px;
          }

          .finance-payout-detail .payout-record-card {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
            padding: 15px;
          }

          .finance-payout-detail .payout-record-id {
            grid-column: 1 / -1;
          }

          .finance-payout-detail .payout-detail-summary {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <button
        type="button"
        className="payout-detail-back"
        onClick={() =>
          navigate('/admin/finance', {
            state: {
              financeSection:
                location.state?.financeSection || 'vendor-payouts',
            },
          })
        }
      >
        <ArrowLeft size={15} />
        Back to finance
      </button>

      <div className="payout-vendor-banner">
        <span className="payout-vendor-avatar" aria-hidden="true">
          <Store size={25} />
        </span>
        <div className="payout-vendor-copy">
          <span>VENDOR SETTLEMENT</span>
          <h1>{detail?.vendor_name || 'Vendor payout details'}</h1>
          <p>
            {detail
              ? `${detail.record_type === 'bill' ? 'Vendor bill' : 'Vendor payout'} · ${detail.items.length} order records`
              : 'Order-by-order payable and payment status'}
          </p>
        </div>
      </div>

      {!isCurrentSettlement ? (
        <div className="loading-state">Loading vendor payout details…</div>
      ) : error ? (
        <div className="payout-detail-error" role="alert">
          {error}
        </div>
      ) : !detail ? (
        <div className="loading-state">Loading vendor payout details…</div>
      ) : (
        <>
          <div className="payout-record-card">
            <div className="payout-record-field payout-record-id">
              <span>Selected record</span>
              <strong>{detail.payout_id}</strong>
            </div>
            <div className="payout-record-field">
              <span>Record status</span>
              <strong>
                <span
                  className={`payout-status payout-status-${detail.transfer_status === 'paid' ? 'paid' : 'unpaid'}`}
                >
                  {detail.transfer_status === 'paid' ? 'Paid' : 'Unpaid'}
                </span>
              </strong>
            </div>
            {(isBill || detail.record_type === 'unbilled') && (
              <>
                <div className="payout-record-field">
                  <span>Bill period</span>
                  <strong>
                    {formatDate(detail.period_start)} –{' '}
                    {formatDate(detail.period_end)}
                  </strong>
                </div>
                <div className="payout-record-field">
                  <span>Generated</span>
                  <strong>{formatDate(detail.created_at)}</strong>
                </div>
              </>
            )}
            {detail.payment_reference && (
              <div className="payout-record-field">
                <span>Transfer reference</span>
                <strong>{detail.payment_reference}</strong>
              </div>
            )}
          </div>

          <div className="payout-detail-summary">
            {hasBillSummary && (
              <>
                <article className="payout-detail-total">
                  <span className="payout-detail-total-icon"><Coins size={20} /></span>
                  <div>
                    <span>Gross sales</span>
                    <strong>{formatInr(detail.gross_sales)}</strong>
                  </div>
                </article>
                <article
                  className={`payout-detail-total${detail.record_type === 'bill' ? ' payout-detail-total-primary' : ''}`}
                >
                  <span className="payout-detail-total-icon"><Wallet size={20} /></span>
                  <div>
                    <span>Admin commission</span>
                    <strong>{formatInr(detail.admin_commission)}</strong>
                  </div>
                </article>
                <article className="payout-detail-total">
                  <span className="payout-detail-total-icon"><ArrowLeftRight size={20} /></span>
                  <div>
                    <span>Return adjustments</span>
                    <strong>{formatInr(detail.return_adjustments)}</strong>
                  </div>
                </article>
              </>
            )}
            <article className="payout-detail-total">
              <span className="payout-detail-total-icon"><Wallet size={20} /></span>
              <div>
                <span>
                  {detail.record_type === 'bill'
                    ? 'Final vendor payable'
                    : 'Total vendor payable'}
                </span>
                <strong>{formatInr(detail.totals.vendor_payable)}</strong>
              </div>
            </article>
            <article className="payout-detail-total">
              <span className="payout-detail-total-icon"><BadgeCheck size={20} /></span>
              <div>
                <span>Paid</span>
                <strong>{formatInr(detail.totals.paid)}</strong>
              </div>
            </article>
            <article className="payout-detail-total">
              <span className="payout-detail-total-icon"><Clock3 size={20} /></span>
              <div>
                <span>Unpaid</span>
                <strong>{formatInr(detail.totals.unpaid)}</strong>
              </div>
            </article>
          </div>

          {detail.items.length === 0 ? (
            <div className="finance-empty">
              No eligible order records were returned for this vendor.
            </div>
          ) : (
            <div className="module-card">
              <div className="table-scroll payout-detail-table-scroll">
                <table
                  className={`data-table payout-detail-table${isBill ? ' payout-bill-table' : ''}`}
                >
                  <thead>
                    <tr>
                      <th><span className="payout-table-heading"><ClipboardList size={12} />Order</span></th>
                      <th><span className="payout-table-heading"><Tag size={12} />Entry</span></th>
                      <th><span className="payout-table-heading"><Package size={12} />Product</span></th>
                      <th><span className="payout-table-heading"><CalendarDays size={12} />Date</span></th>
                      <th><span className="payout-table-heading"><Package size={12} />Qty</span></th>
                      <th><span className="payout-table-heading"><Coins size={12} />Unit price</span></th>
                      <th><span className="payout-table-heading"><Coins size={12} />Item total</span></th>
                      {isBill && (
                        <>
                          <th><span className="payout-table-heading"><Coins size={12} />Gross sales</span></th>
                          <th><span className="payout-table-heading"><Percent size={12} />Admin commission</span></th>
                          <th><span className="payout-table-heading"><ArrowLeftRight size={12} />Return adjustment</span></th>
                        </>
                      )}
                      <th><span className="payout-table-heading"><Wallet size={12} />Vendor payable</span></th>
                      <th><span className="payout-table-heading"><BadgeCheck size={12} />Status</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.map((item) => (
                      <tr key={item.id}>
                        <td
                          className={isBill ? 'payout-bill-order-cell' : ''}
                          title={item.order_number || item.order_id || ''}
                        >
                          {item.order_number || item.order_id || '—'}
                        </td>
                        <td>
                          {item.entry_type === 'return'
                            ? 'Return / Refund'
                            : item.entry_type === 'exchange'
                              ? 'Exchange'
                              : 'Sale'}
                        </td>
                        <td
                          className={isBill ? 'payout-bill-product-cell' : ''}
                          title={item.product_name || ''}
                        >
                          {item.product_name || '—'}
                        </td>
                        <td className={isBill ? 'payout-bill-number-cell' : ''}>
                          {formatDate(item.created_at)}
                        </td>
                        <td className={isBill ? 'payout-bill-number-cell' : ''}>
                          {item.quantity ?? '—'}
                        </td>
                        <td className={isBill ? 'payout-bill-number-cell' : ''}>
                          {formatInr(item.unit_price)}
                        </td>
                        <td className={isBill ? 'payout-bill-number-cell' : ''}>
                          {formatInr(item.total_price)}
                        </td>
                        {isBill && (
                          <>
                            <td className="payout-bill-number-cell">
                              {formatInr(item.gross_sales)}
                            </td>
                            <td className="payout-bill-number-cell">
                              {formatInr(item.admin_commission)}
                            </td>
                            <td className="payout-bill-number-cell">
                              {formatInr(item.adjustment_amount)}
                            </td>
                          </>
                        )}
                        <td className={isBill ? 'payout-bill-number-cell' : ''}>
                          {formatInr(item.vendor_payable)}
                        </td>
                        <td>
                          <span
                            className={`payout-status payout-status-${item.payout_status}`}
                          >
                            {item.payout_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th colSpan={isBill ? 10 : 7}>
                        Total vendor payable
                      </th>
                      <th>{formatInr(detail.totals.vendor_payable)}</th>
                      <th>
                        <span className="payout-total-status">
                          <span>Paid {formatInr(detail.totals.paid)}</span>
                          <span>Unpaid {formatInr(detail.totals.unpaid)}</span>
                        </span>
                      </th>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
