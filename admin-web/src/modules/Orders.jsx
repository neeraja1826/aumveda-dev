import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import {
  getResource,
  updateResourceStatus,
  getOrderDetails,
  markCodPaymentSuccessful,
  downloadOrderInvoice,
} from '../services/adminService.js';
import { AyurvedicHeroBanner } from '../components/AyurvedicDoodles.jsx';

const statuses = [
  'placed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

function getOrderVendorNames(orderItems) {
  if (!Array.isArray(orderItems)) return [];

  return [
    ...new Set(
      orderItems
        .map((item) => String(item.vendor_name || '').trim())
        .filter(Boolean)
    ),
  ];
}

export default function Orders() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');
  const [reload, setReload] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [invoiceDownloading, setInvoiceDownloading] = useState(false);

  async function openOrderDetails(order) {
    setSelectedOrder(order);
    setOrderDetails(null);
    setDetailsError('');
    setDetailsLoading(true);

    try {
      const result = await getOrderDetails(order.id);
      setOrderDetails(result?.data ?? result?.order ?? result);
    } catch (requestError) {
      console.error('Order details error:', requestError);
      setDetailsError(
        requestError.message || 'Unable to load order details.'
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  function closeOrderDetails() {
    setSelectedOrder(null);
    setOrderDetails(null);
    setDetailsError('');
  }

  async function handleDownloadInvoice(order) {
    try {
      const orderId = order?.id;

      if (!orderId) {
        throw new Error('Order ID is missing.');
      }

      setInvoiceDownloading(true);

      const blob = await downloadOrderInvoice(orderId);

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `AUMVEDA-Invoice-${
        order.order_number || orderId
      }.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (requestError) {
      console.error('Invoice download failed:', requestError);

      setDetailsError(
        requestError.message || 'Unable to download invoice.'
      );
    } finally {
      setInvoiceDownloading(false);
    }
  }

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');

    getResource('orders', {
      ...(status ? { status } : {}),
      ...(paymentMethod ? { payment_method: paymentMethod } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
      limit: pageSize,
      offset,
    })
      .then((result) => {
        if (!active) return;

        setItems(result.items || []);
        setTotal(result.total || 0);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.message || 'Unable to load orders.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [status, paymentMethod, search, offset, reload]);

  async function changeStatus(order, value) {
    if (updatingId) return;

    setUpdatingId(order.id);
    setError('');

    try {
      await updateResourceStatus('orders', order.id, value);
      setReload((current) => current + 1);
    } catch (requestError) {
      setError(
        requestError.message || 'Unable to update order status.'
      );
    } finally {
      setUpdatingId('');
    }
  }

  async function confirmCodPayment(order) {
    if (updatingId || order.status !== 'delivered') return;

    const orderLabel = order.order_number || order.id;
    if (
      !window.confirm(
        `Confirm cash was collected for delivered COD order ${orderLabel}?`
      )
    ) {
      return;
    }

    setUpdatingId(order.id);
    setError('');

    try {
      const result = await markCodPaymentSuccessful(order.id);
      const updatedOrder = result?.order;
      const paymentRecord = result?.payment;

      if (
        updatedOrder?.payment_status !== 'paid' ||
        paymentRecord?.status !== 'paid' ||
        String(paymentRecord?.order_id) !== String(order.id)
      ) {
        throw new Error(
          'The order and payment record could not both be confirmed. Refresh before retrying.'
        );
      }

      setItems((current) =>
        current.map((item) =>
          item.id === order.id
            ? { ...item, ...updatedOrder }
            : item
        )
      );
      setOrderDetails((current) =>
        current?.id === order.id
          ? { ...current, ...updatedOrder }
          : current
      );
    } catch (requestError) {
      setError(
        requestError.message ||
          'Unable to confirm COD payment.'
      );
    } finally {
      setUpdatingId('');
    }
  }

  const orderStatusSummary = {
    pending: items.filter(
      (order) => order.status === 'pending'
    ).length,
    processing: items.filter(
      (order) => order.status === 'processing'
    ).length,
    shipped: items.filter(
      (order) => order.status === 'shipped'
    ).length,
    delivered: items.filter(
      (order) => order.status === 'delivered'
    ).length,
  };

  return (
    <section className="module-page orders-page">
      <AyurvedicHeroBanner
        eyebrow="AUMVEDA DISPATCH & FULFILLMENT"
        title="Customer Orders & Delivery Management"
        description="Monitor prescription and wellness deliveries, process order shipments, and oversee customer fulfillment."
        badgeText={`${total} Total Orders`}
        doodle="tonic"
      >
        <button
          type="button"
          className="primary-button"
          onClick={() => setReload((current) => current + 1)}
          disabled={loading}
        >
          Refresh
        </button>
      </AyurvedicHeroBanner>

      <div className="module-card">
        <div className="order-summary-grid">
          <div className="order-summary-card" data-order-status="pending">
            <span>Pending</span>
            <strong>{orderStatusSummary.pending}</strong>
          </div>

          <div className="order-summary-card" data-order-status="processing">
            <span>Processing</span>
            <strong>{orderStatusSummary.processing}</strong>
          </div>

          <div className="order-summary-card" data-order-status="shipped">
            <span>Shipped</span>
            <strong>{orderStatusSummary.shipped}</strong>
          </div>

          <div className="order-summary-card" data-order-status="delivered">
            <span>Delivered</span>
            <strong>{orderStatusSummary.delivered}</strong>
          </div>
        </div>

        <div className="module-toolbar">
          <span className="orders-count">
            {loading ? 'Loading orders…' : `${total} orders`}
          </span>

          <input
            type="search"
            className="orders-search"
            value={search}
            placeholder="Search order number..."
            aria-label="Search orders"
            onChange={(event) => {
              setSearch(event.target.value);
              setOffset(0);
            }}
          />

          <select
            className="orders-status-filter"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setOffset(0);
            }}
            aria-label="Filter orders by status"
          >
            <option value="">All statuses</option>

            {statuses.map((value) => (
              <option key={value} value={value}>
                {value.charAt(0).toUpperCase() + value.slice(1)}
              </option>
            ))}
          </select>

          <select
            className="orders-payment-filter"
            value={paymentMethod}
            onChange={(event) => {
              setPaymentMethod(event.target.value);
              setOffset(0);
            }}
            aria-label="Filter orders by payment method"
          >
            <option value="">All payment methods</option>
            <option value="cod">Cash on delivery</option>
            <option value="online">Online</option>
          </select>
        </div>

        {error && (
          <div className="error-state" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            Loading orders…
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state orders-empty-state">
            <div
              className="orders-empty-icon"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 48 48"
                width="44"
                height="44"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <rect
                  x="9"
                  y="7"
                  width="30"
                  height="34"
                  rx="5"
                />
                <path d="M17 17h14M17 24h14M17 31h8" />
              </svg>
            </div>

            <h3>
              {status
                ? `No ${status} orders`
                : paymentMethod
                  ? `No ${paymentMethod.toUpperCase()} orders`
                : 'No orders yet'}
            </h3>

            <p>
              {status || paymentMethod
                ? 'Try adjusting the order status or payment method filters.'
                : 'Orders will appear here when customers place them through the AUMVEDA store.'}
            </p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Products</th>
                  <th>Order</th>
                  <th>Vendor</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Payment Status</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item) => {
                  const vendorNames = getOrderVendorNames(item.order_items);

                  return (
                  <tr key={item.id}>
                    <td>
                      <div className="order-products-cell">
                        {(item.order_items || [])
                          .slice(0, 2)
                          .map((orderItem, index) => (
                            <div
                              className="order-product-summary"
                              key={orderItem.id || `${item.id}-${index}`}
                            >
                              {orderItem.image_url ? (
                                <img
                                  src={orderItem.image_url}
                                  alt=""
                                  className="order-product-thumbnail"
                                  loading="lazy"
                                />
                              ) : (
                                <span className="order-product-thumbnail order-product-placeholder">
                                  <Package size={16} aria-hidden="true" />
                                </span>
                              )}
                              <span className="order-product-name">
                                {orderItem.product_name || 'Product'}
                              </span>
                              <span className="order-product-quantity">
                                ×{orderItem.quantity ?? 0}
                              </span>
                            </div>
                          ))}
                        {(item.order_items || []).length === 0 && (
                          <span className="order-product-empty">
                            No item details
                          </span>
                        )}
                        {(item.order_items || []).length > 2 && (
                          <span className="order-products-more">
                            +{item.order_items.length - 2} more
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="order-number-button"
                        onClick={() => openOrderDetails(item)}
                        title={item.order_number || item.id}
                        aria-label={`View details for order ${
                          item.order_number || item.id
                        }`}
                      >
                        {item.order_number || item.id}
                      </button>
                    </td>

                    <td>
                      <div
                        className="order-vendors-cell"
                        title={vendorNames.join(', ')}
                      >
                        {vendorNames.length > 0 ? (
                          <>
                            <span className="order-vendor-name">
                              {vendorNames[0]}
                            </span>
                            {vendorNames.length > 1 && (
                              <span className="order-vendors-more">
                                +{vendorNames.length - 1} more
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="order-vendor-empty">—</span>
                        )}
                      </div>
                    </td>

                    <td>
                      <span
                        className="order-customer-name"
                        title={
                          item.recipient_name ||
                          item.customer_name ||
                          ''
                        }
                      >
                        {item.recipient_name ||
                        item.customer_name ||
                        '—'}
                      </span>
                    </td>

                    <td className="order-total-cell">
                      {item.total_amount == null
                        ? '—'
                        : `₹${Number(
                            item.total_amount
                          ).toLocaleString('en-IN')}`}
                    </td>

                    <td>
                      <span
                        className={`payment-status-badge ${
                          item.payment_status === 'paid'
                            ? 'payment-status-paid'
                            : 'payment-status-pending'
                        }`}
                      >
                        {item.payment_status === 'paid'
                          ? 'Successful'
                          : item.payment_status || 'Unknown'}
                      </span>
                      {item.payment_method?.toLowerCase() ===
                        'cod' &&
                        item.payment_status?.toLowerCase() ===
                          'pending' && (
                          <button
                            type="button"
                            className="secondary-button cod-payment-action"
                            onClick={() =>
                              confirmCodPayment(item)
                            }
                            disabled={
                              Boolean(updatingId) ||
                              item.status !== 'delivered'
                            }
                            title={
                              item.status === 'delivered'
                                ? 'Confirm only after cash is collected.'
                                : 'Available after the order is delivered.'
                            }
                          >
                            {updatingId === item.id
                              ? 'Saving…'
                              : item.status === 'delivered'
                                ? 'Mark successful'
                                : 'After delivery'}
                          </button>
                        )}
                    </td>

                    <td>
                      {item.created_at
                        ? new Date(
                            item.created_at
                          ).toLocaleDateString('en-IN')
                        : '—'}
                    </td>

                    <td>
                      <select
                        className={`order-status-select order-status-${item.status || 'placed'}`}
                        value={item.status || 'pending'}
                        disabled={updatingId !== ''}
                        onChange={(event) =>
                          changeStatus(
                            item,
                            event.target.value
                          )
                        }
                        aria-label={`Status for order ${
                          item.order_number || item.id
                        }`}
                      >
                        {statuses.map((value) => (
                          <option
                            key={value}
                            value={value}
                          >
                            {value.charAt(0).toUpperCase() +
                              value.slice(1)}
                          </option>
                        ))}
                      </select>
                    </td>

                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="orders-pagination">
          <span>
            {total === 0
              ? 'No orders'
              : `Showing ${offset + 1}–${Math.min(
                  offset + items.length,
                  total
                )} of ${total} orders`}
          </span>

          <div>
            <button
              type="button"
              className="secondary-button"
              disabled={offset === 0 || loading}
              onClick={() =>
                setOffset((current) =>
                  Math.max(0, current - pageSize)
                )
              }
            >
              Previous
            </button>

            <button
              type="button"
              className="secondary-button"
              disabled={
                offset + pageSize >= total || loading
              }
              onClick={() =>
                setOffset(
                  (current) => current + pageSize
                )
              }
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {selectedOrder && (
        <div
          className="order-modal-overlay"
          onClick={closeOrderDetails}
        >
          <div
            className="order-modal"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="order-modal-header">
              <div>
                <h2>Order Details</h2>

                <p>
                  {orderDetails?.order_number ||
                    selectedOrder.order_number ||
                    'Loading order...'}
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                {orderDetails?.payment_status ===
                  'paid' && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() =>
                      handleDownloadInvoice(
                        orderDetails
                      )
                    }
                    disabled={invoiceDownloading}
                  >
                    {invoiceDownloading
                      ? 'Downloading…'
                      : 'Download Invoice'}
                  </button>
                )}

                <button
                  type="button"
                  className="order-modal-close"
                  onClick={closeOrderDetails}
                  aria-label="Close order details"
                >
                  ×
                </button>
              </div>
            </div>

            {detailsLoading && (
              <p>Loading order details...</p>
            )}

            {detailsError && (
              <p className="order-modal-error">
                {detailsError}
              </p>
            )}

            {!detailsLoading && orderDetails && (
              <div className="order-modal-content">
                <section className="order-detail-section">
                  <h3>Order Information</h3>

                  <p>
                    <strong>Order Number:</strong>{' '}
                    {orderDetails.order_number || '—'}
                  </p>

                  <p>
                    <strong>Order Status:</strong>{' '}
                    {orderDetails.status || '—'}
                  </p>

                  <p>
                    <strong>Payment Status:</strong>{' '}
                    <span
                      className={`payment-status-badge ${
                        orderDetails.payment_status ===
                        'paid'
                          ? 'payment-status-paid'
                          : 'payment-status-pending'
                      }`}
                    >
                      {orderDetails.payment_status === 'paid'
                        ? 'Successful'
                        : orderDetails.payment_status || 'Unknown'}
                    </span>
                  </p>

                  {orderDetails.status ===
                    'delivered' &&
                    orderDetails.payment_status !==
                      'paid' && (
                      <p className="payment-warning">
                        Payment verification required:
                        this order is delivered, but
                        payment is not marked as paid.
                      </p>
                    )}

                  <p>
                    <strong>Payment Method:</strong>{' '}
                    {orderDetails.payment_method?.toUpperCase() ||
                      '—'}
                  </p>

                  <p>
                    <strong>Order Date:</strong>{' '}
                    {orderDetails.created_at
                      ? new Date(
                          orderDetails.created_at
                        ).toLocaleString()
                      : '—'}
                  </p>
                </section>

                <section className="order-detail-section">
                  <h3>Shipping Address</h3>

                  {orderDetails.shipping_address ? (
                    <>
                      <p>
                        <strong>
                          {orderDetails.shipping_address
                            .recipient_name || '—'}
                        </strong>
                      </p>

                      <p>
                        {orderDetails.shipping_address
                          .address_line1 || ''}

                        {orderDetails.shipping_address
                          .address_line2
                          ? `, ${orderDetails.shipping_address.address_line2}`
                          : ''}
                      </p>

                      <p>
                        {[
                          orderDetails.shipping_address
                            .city,
                          orderDetails.shipping_address
                            .state,
                          orderDetails.shipping_address
                            .postal_code,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </p>

                      <p>
                        {orderDetails.shipping_address
                          .country || ''}
                      </p>

                      <p>
                        Phone:{' '}
                        {orderDetails.shipping_address
                          .phone || '—'}
                      </p>
                    </>
                  ) : (
                    <p>
                      No shipping address available.
                    </p>
                  )}
                </section>

                <section className="order-detail-section">
                  <h3>Order Items</h3>

                  {(orderDetails.order_items || [])
                    .length > 0 ? (
                    <div className="order-items-list">
                      {orderDetails.order_items.map(
                        (item) => (
                          <div
                            className="order-item"
                            key={item.id}
                          >
                            <div className="order-item-product">
                              {item.image_url ? (
                                <img
                                  src={item.image_url}
                                  alt=""
                                  className="order-item-image"
                                />
                              ) : (
                                <span className="order-item-image order-product-placeholder">
                                  <Package size={18} aria-hidden="true" />
                                </span>
                              )}

                              <div>
                              <strong>
                                {item.product_name ||
                                  'Product'}
                              </strong>

                              <p>
                                SKU: {item.sku || '—'}
                                {item.variant_name
                                  ? ` · ${item.variant_name}`
                                  : ''}
                              </p>

                              <p>
                                Vendor: {item.vendor_name || '—'}
                              </p>

                              <p>
                                Quantity:{' '}
                                {item.quantity ?? 0}
                              </p>
                              </div>
                            </div>

                            <strong>
                              ₹
                              {Number(
                                item.total_price ?? 0
                              ).toFixed(2)}
                            </strong>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <p>
                      No order items available.
                    </p>
                  )}
                </section>

                <section className="order-detail-section order-price-summary">
                  <h3>Price Summary</h3>

                  <p>
                    <span>Subtotal</span>
                    <span>
                      ₹
                      {Number(
                        orderDetails.subtotal ?? 0
                      ).toFixed(2)}
                    </span>
                  </p>

                  {orderDetails.coupon_code && (
                    <p>
                      <span>Coupon</span>
                      <span>{orderDetails.coupon_code}</span>
                    </p>
                  )}

                  {Number(orderDetails.discount ?? 0) > 0 && (
                    <p>
                      <span>
                        {orderDetails.coupon_code
                          ? 'Coupon discount'
                          : 'Discount'}
                      </span>
                      <span>
                        −₹
                        {Number(
                          orderDetails.discount
                        ).toFixed(2)}
                      </span>
                    </p>
                  )}

                  <p>
                    <span>Shipping</span>
                    <span>
                      ₹
                      {Number(
                        orderDetails.shipping ?? 0
                      ).toFixed(2)}
                    </span>
                  </p>

                  <p>
                    <span>Tax</span>
                    <span>
                      ₹
                      {Number(
                        orderDetails.tax ?? 0
                      ).toFixed(2)}
                    </span>
                  </p>

                  <p className="order-grand-total">
                    <strong>Total</strong>

                    <strong>
                      ₹
                      {Number(
                        orderDetails.total_amount ??
                          orderDetails.total ??
                          0
                      ).toFixed(2)}
                    </strong>
                  </p>
                </section>

                {orderDetails.billing_address && (
                  <section className="order-detail-section">
                    <h3>Billing Address</h3>

                    <p>
                      <strong>
                        {orderDetails.billing_address
                          .recipient_name || '—'}
                      </strong>
                    </p>

                    <p>
                      {[
                        orderDetails.billing_address
                          .address_line1,
                        orderDetails.billing_address
                          .address_line2,
                        orderDetails.billing_address.city,
                        orderDetails.billing_address.state,
                        orderDetails.billing_address
                          .postal_code,
                        orderDetails.billing_address
                          .country,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>

                    <p>
                      Phone:{' '}
                      {orderDetails.billing_address
                        .phone || '—'}
                    </p>
                  </section>
                )}

                {orderDetails.customer_notes && (
                  <section className="order-detail-section">
                    <h3>Customer Notes</h3>
                    <p>
                      {orderDetails.customer_notes}
                    </p>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        .orders-page .order-summary-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin: 16px 18px 24px;
        }

        .orders-page .order-summary-card {
          position: relative;
          display: flex;
          min-height: 88px;
          flex-direction: column;
          justify-content: space-between;
          padding: 18px;
          overflow: hidden;
          background: linear-gradient(145deg, #fff 0%, #f8fbf7 100%);
          border: 1px solid #E7EAE2;
          border-radius: 16px;
          box-shadow: 0 5px 16px -10px rgba(18, 61, 43, 0.3);
        }

        .orders-page .order-summary-card span {
          display: block;
          color: #627268;
          font-size: 13px;
          font-weight: 600;
        }

        .orders-page .order-summary-card strong {
          color: var(--brand-primary);
          font-size: 26px;
          line-height: 1;
        }

        .orders-page .order-summary-card::after {
          position: absolute;
          top: 0;
          right: 0;
          width: 4px;
          height: 100%;
          background: #8bad81;
          content: '';
        }

        .orders-page .order-summary-card[data-order-status="pending"]::after {
          background: #d7a24a;
        }

        .orders-page .order-summary-card[data-order-status="processing"]::after {
          background: #8199c4;
        }

        .orders-page .order-summary-card[data-order-status="shipped"]::after {
          background: #65a69a;
        }

        .orders-page .order-summary-card[data-order-status="delivered"]::after {
          background: #6ea778;
        }

        .orders-page .module-toolbar {
          display: grid;
          grid-template-columns: minmax(100px, 0.55fr) minmax(220px, 1.4fr) minmax(160px, 0.8fr) minmax(190px, 0.95fr);
          justify-content: stretch;
          align-items: center;
          gap: 12px;
          padding: 14px 18px;
          background: linear-gradient(180deg, #fff 0%, #fbfcfa 100%);
        }

        .orders-page .module-toolbar > span {
          color: #496052;
          font-size: 12px;
          font-weight: 600;
        }

        .orders-page .orders-count {
          display: inline-flex;
          align-items: center;
          min-height: 40px;
          white-space: nowrap;
        }

        .orders-page .module-toolbar input,
        .orders-page .module-toolbar select {
          width: 100%;
          min-width: 0;
          min-height: 42px;
          background-color: #fff;
          border-color: #E5EBE4;
          border-radius: 11px;
          box-shadow: 0 2px 6px rgba(18, 61, 43, 0.03);
        }

        .orders-page .module-toolbar input:hover,
        .orders-page .module-toolbar select:hover {
          border-color: #a9c7a6;
        }

        .orders-page .table-scroll {
          border-top: 1px solid #edf3ec;
          overflow-x: auto;
        }

        .orders-page .data-table {
          width: 100%;
          min-width: 1280px;
          table-layout: fixed;
          border-collapse: separate;
          border-spacing: 0;
        }

        .orders-page .data-table th,
        .orders-page .data-table td {
          padding: 12px;
          vertical-align: middle;
          overflow-wrap: normal;
        }

        .orders-page .data-table th:nth-child(1),
        .orders-page .data-table td:nth-child(1) {
          width: 20%;
        }

        .orders-page .data-table th:nth-child(2),
        .orders-page .data-table td:nth-child(2) {
          width: 12%;
        }

        .orders-page .data-table th:nth-child(3),
        .orders-page .data-table td:nth-child(3) {
          width: 13%;
        }

        .orders-page .data-table th:nth-child(4),
        .orders-page .data-table td:nth-child(4) {
          width: 9%;
        }

        .orders-page .data-table th:nth-child(5),
        .orders-page .data-table td:nth-child(5) {
          width: 9%;
        }

        .orders-page .data-table th:nth-child(6),
        .orders-page .data-table td:nth-child(6) {
          width: 15%;
        }

        .orders-page .data-table th:nth-child(7),
        .orders-page .data-table td:nth-child(7) {
          width: 10%;
        }

        .orders-page .data-table th:nth-child(8),
        .orders-page .data-table td:nth-child(8) {
          width: 12%;
        }

        .orders-page .data-table td:nth-child(5),
        .orders-page .data-table td:nth-child(7) {
          white-space: nowrap;
        }

        .orders-page .data-table td:nth-child(5) {
          text-align: left;
          padding-left: 18px;
        }

        .orders-page .data-table th:nth-child(5) {
          text-align: left;
          padding-left: 18px;
        }

        .orders-page .data-table th:nth-child(4),
        .orders-page .data-table td:nth-child(4) {
          text-align: right;
          padding-right: 18px;
        }

        .orders-page .order-status-select {
          appearance: none !important;
          -webkit-appearance: none !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          padding: 4px 22px 4px 11px !important;
          border-radius: 9999px !important;
          font-size: 11.5px !important;
          font-weight: 600 !important;
          letter-spacing: 0.2px !important;
          cursor: pointer !important;
          min-height: 26px !important;
          height: 26px !important;
          line-height: 1 !important;
          box-shadow: none !important;
        }

        .orders-page .order-number-button {
          display: block;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-weight: 600;
        }

        .orders-page .order-vendors-cell {
          display: grid;
          gap: 5px;
          min-width: 0;
        }

        .orders-page .order-vendor-name,
        .orders-page .order-customer-name {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .orders-page .order-vendor-name {
          color: #284f3b;
          font-size: 12px;
          font-weight: 650;
        }

        .orders-page .order-vendors-more,
        .orders-page .order-vendor-empty {
          color: #718076;
          font-size: 11px;
        }

        .orders-page .order-total-cell {
          font-weight: 650;
          color: var(--brand-primary);
        }

        .orders-page .order-status-select {
          width: 100%;
          max-width: 130px;
        }

        .orders-page .data-table tbody tr:hover {
          background: linear-gradient(90deg, #f5faf4 0%, #fff 100%);
        }

        .orders-page .order-products-cell {
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 190px;
          max-width: 280px;
        }

        .orders-page .order-product-summary {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }

        .orders-page .order-product-thumbnail {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          flex: 0 0 34px;
          border: 1px solid #E7EAE2;
          border-radius: 7px;
          object-fit: cover;
          background: #F8FAF7;
        }

        .orders-page .order-product-placeholder {
          color: #66806B;
        }

        .orders-page .order-product-name {
          overflow: hidden;
          color: #263B2F;
          font-size: 12px;
          font-weight: 600;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .orders-page .order-product-quantity {
          flex-shrink: 0;
          color: #68756C;
          font-size: 11px;
        }

        .orders-page .order-products-more,
        .orders-page .order-product-empty {
          color: #68756C;
          font-size: 11px;
        }

        .orders-page .orders-pagination {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          padding: 16px 18px;
          font-size: 12px;
          color: #77747a;
        }

        .orders-page .orders-pagination > div {
          display: flex;
          gap: 8px;
        }

        .orders-page .orders-empty-state {
          padding: 42px 20px;
          text-align: center;
        }

        .orders-page .orders-empty-icon {
          margin-bottom: 12px;
          color: #557563;
        }

        .orders-page .orders-empty-state h3 {
          margin: 0 0 8px;
        }

        .orders-page .orders-empty-state p {
          margin: 0 auto;
          max-width: 420px;
          line-height: 1.6;
          opacity: 0.7;
        }

        .order-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 20px;
          background: rgba(20, 30, 24, 0.55);
        }

        .order-modal {
          width: 100%;
          max-width: 720px;
          max-height: 90vh;
          overflow-y: auto;
          background: #fff;
          border-radius: 16px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
        }

        .order-modal-header {
          position: sticky;
          top: 0;
          z-index: 1;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          padding: 22px 24px;
          background: #fff;
          border-bottom: 1px solid #e8eee8;
        }

        .order-modal-header h2 {
          margin: 0 0 6px;
          color: #244b36;
          font-size: 22px;
        }

        .order-modal-header p {
          margin: 0;
          color: #68756c;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .order-modal-close {
          border: none;
          background: transparent;
          color: #526157;
          font-size: 28px;
          line-height: 1;
          cursor: pointer;
        }

        .order-modal-content {
          padding: 8px 24px 24px;
        }

        .order-detail-section {
          padding: 16px 0;
          border-bottom: 1px solid #e8eee8;
        }

        .order-detail-section h3 {
          margin: 0 0 14px;
          color: #244b36;
          font-size: 16px;
        }

        .order-detail-section p {
          margin: 8px 0;
          color: #536057;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .order-items-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .order-item {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          padding: 16px 18px;
          background: #FAF9F4;
          border: 1px solid #E7EAE2;
          border-radius: 12px;
          transition: border-color 0.15s ease;
        }

        .order-item:hover {
          border-color: #BED8BD;
        }

        .order-item-product {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          min-width: 0;
        }

        .order-item-image {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 52px;
          height: 52px;
          flex: 0 0 52px;
          border: 1px solid #E7EAE2;
          border-radius: 9px;
          object-fit: cover;
          background: #FFFFFF;
          color: #66806B;
        }

        .order-item-product > div {
          min-width: 0;
        }

        .order-item > strong {
          white-space: nowrap;
          color: var(--brand-primary);
          font-weight: 700;
        }

        .order-price-summary > p {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          margin: 10px 0;
          color: #5F6E64;
          font-size: 13.5px;
        }

        .order-price-summary .order-grand-total {
          padding-top: 14px;
          border-top: 1px solid #EDF3EC;
          color: var(--brand-primary);
          font-family: 'Playfair Display', Georgia, serif;
          font-size: 20px;
          font-weight: 700;
        }

        .order-modal-error {
          margin: 20px 24px;
          color: #b42318;
        }

        @media (max-width: 620px) {
          .orders-page .module-toolbar {
            grid-template-columns: minmax(0, 1fr);
            align-items: stretch;
          }

          .orders-page .module-toolbar input,
          .orders-page .module-toolbar select {
            width: 100%;
          }
        }

        @media (max-width: 768px) {
          .orders-page .order-summary-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
            margin: 12px 12px 18px;
          }

          .orders-page .order-summary-card {
            min-height: 80px;
            padding: 14px 16px;
          }

          .orders-page .module-toolbar {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 620px) {
          .orders-page .module-toolbar {
            grid-template-columns: minmax(0, 1fr);
          }

          .orders-page .orders-count {
            min-height: auto;
          }
        }

        @media (max-width: 600px) {
          .order-modal-overlay {
            padding: 10px;
          }

          .order-modal {
            max-height: 94vh;
            border-radius: 12px;
          }

          .order-modal-header,
          .order-modal-content {
            padding-left: 16px;
            padding-right: 16px;
          }

          .order-item {
            flex-direction: column;
            gap: 6px;
          }

          .order-item-product {
            width: 100%;
          }
        }

        .payment-status-badge {
          display: inline-block;
          padding: 4px 9px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 600;
          text-transform: capitalize;
        }

        .payment-status-paid {
          color: #216e41;
          background: #e7f5eb;
        }

        .payment-status-pending {
          color: #8a5a00;
          background: #fff3d6;
        }

        .payment-warning {
          margin-top: 12px !important;
          padding: 10px 12px;
          border: 1px solid #f0d18a;
          border-radius: 8px;
          background: #fff8e8;
          color: #805600 !important;
          font-size: 13px;
        }
      `}</style>
    </section>
  );
}