import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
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

        .finance-payout-detail .payout-detail-heading h1 {
          margin: 0 0 5px;
          color: var(--brand-primary);
          font-size: 26px;
        }

        .finance-payout-detail .payout-detail-heading p {
          margin: 0;
          color: var(--muted);
          font-size: 13px;
        }

        .finance-payout-detail .payout-detail-back {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          width: fit-content;
          min-width: 0;
          margin: 0 0 12px;
          padding: 7px 10px;
          border: 1px solid var(--border);
          border-radius: 9px;
          color: var(--brand-primary);
          background: #fff;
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
          grid-template-columns: minmax(190px, 1.25fr) repeat(3, minmax(150px, 1fr));
          gap: 16px;
          align-items: center;
          margin: 0 0 18px;
          padding: 18px 20px;
          border: 1px solid #d6e5d5;
          border-radius: 14px;
          background: linear-gradient(110deg, #f1f7f0 0%, #fbfcfa 70%);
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
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: 12px;
          margin-bottom: 18px;
        }

        .finance-payout-detail .payout-detail-total {
          display: grid;
          gap: 8px;
          padding: 16px;
          border: 1px solid var(--border);
          border-radius: 12px;
          background: #fff;
        }

        .finance-payout-detail .payout-detail-total span {
          color: var(--muted);
          font-size: 12px;
        }

        .finance-payout-detail .payout-detail-total strong {
          color: var(--brand-primary);
          font-size: 19px;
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

        .finance-payout-detail .payout-bill-table {
          width: 1510px;
          min-width: 1510px;
          table-layout: fixed;
        }

        .finance-payout-detail .payout-bill-table th,
        .finance-payout-detail .payout-bill-table td {
          padding: 12px 10px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(1),
        .finance-payout-detail .payout-bill-table td:nth-child(1) {
          width: 150px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(2),
        .finance-payout-detail .payout-bill-table td:nth-child(2) {
          width: 120px;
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

        .finance-payout-detail .payout-bill-table th:nth-child(n + 6) {
          width: 115px;
        }

        .finance-payout-detail .payout-bill-table th:nth-child(9),
        .finance-payout-detail .payout-bill-table td:nth-child(9),
        .finance-payout-detail .payout-bill-table th:nth-child(10),
        .finance-payout-detail .payout-bill-table td:nth-child(10) {
          width: 145px;
        }

        .finance-payout-detail .payout-bill-table td {
          overflow-wrap: normal;
          word-break: normal;
        }

        .finance-payout-detail .payout-bill-table .payout-bill-order-cell {
          overflow-wrap: anywhere;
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

          .finance-payout-detail .payout-record-card {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
            padding: 15px;
          }

          .finance-payout-detail .payout-record-id {
            grid-column: 1 / -1;
          }

          .finance-payout-detail .payout-detail-summary {
            grid-template-columns: repeat(2, minmax(0, 1fr));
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

      <div className="payout-detail-heading">
        <div>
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
            {isBill && (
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
            {detail.record_type === 'bill' && (
              <>
                <article className="payout-detail-total">
                  <span>Gross sales</span>
                  <strong>{formatInr(detail.gross_sales)}</strong>
                </article>
                <article
                  className={`payout-detail-total${detail.record_type === 'bill' ? ' payout-detail-total-primary' : ''}`}
                >
                  <span>Admin commission</span>
                  <strong>{formatInr(detail.admin_commission)}</strong>
                </article>
                <article className="payout-detail-total">
                  <span>Return adjustments</span>
                  <strong>{formatInr(detail.return_adjustments)}</strong>
                </article>
              </>
            )}
            <article className="payout-detail-total">
              <span>
                {detail.record_type === 'bill'
                  ? 'Final vendor payable'
                  : 'Total vendor payable'}
              </span>
              <strong>{formatInr(detail.totals.vendor_payable)}</strong>
            </article>
            <article className="payout-detail-total">
              <span>Paid</span>
              <strong>{formatInr(detail.totals.paid)}</strong>
            </article>
            <article className="payout-detail-total">
              <span>Unpaid</span>
              <strong>{formatInr(detail.totals.unpaid)}</strong>
            </article>
          </div>

          {detail.items.length === 0 ? (
            <div className="finance-empty">
              No eligible order records were returned for this vendor.
            </div>
          ) : (
            <div className="module-card">
              <div className="table-scroll">
                <table
                  className={`data-table${isBill ? ' payout-bill-table' : ''}`}
                >
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Entry</th>
                      <th>Product</th>
                      <th>Date</th>
                      <th>Qty</th>
                      <th>Unit price</th>
                      <th>Item total</th>
                      {isBill && (
                        <>
                          <th>Gross sales</th>
                          <th>Admin commission</th>
                          <th>Return adjustment</th>
                        </>
                      )}
                      <th>Vendor payable</th>
                      <th>Status</th>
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
                        Paid {formatInr(detail.totals.paid)} · Unpaid{' '}
                        {formatInr(detail.totals.unpaid)}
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
