import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeIndianRupee,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  CreditCard,
  Download,
  Layers3,
  MapPin,
  Package,
  PackageCheck,
  Store,
  Truck,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import {
  getResource,
  updateResourceStatus,
  getOrderDetails,
  markCodPaymentSuccessful,
  downloadOrderInvoice,
} from '../services/adminService.js';
import { AyurvedicHeroBanner } from '../components/AyurvedicDoodles.jsx';
import AdminTableWrapper from '../components/AdminTableWrapper.jsx';

const statuses = [
  'placed',
  'processing',
  'shipped',
  'out_for_delivery',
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

function formatOrderStatus(value) {
  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function isPlaceholderActorName(name) {
  return [
    'customer',
    'none',
    'null',
    'unknown',
    'unknown business',
    'unknown user',
    'vendor staff',
  ].includes(String(name || '').trim().toLowerCase());
}

function getStatusHistoryAttribution(event) {
  const actor = event.actor || {};
  const actorType = String(actor.type || event.actor_type || '')
    .trim()
    .toLowerCase();
  const actorRole = String(actor.role || event.actor_role || '')
    .trim()
    .toLowerCase();
  const vendorNames = [...new Set([
    event.vendor?.name,
    ...(Array.isArray(event.vendors)
      ? event.vendors.map((vendor) => vendor.name)
      : []),
  ]
    .filter((name) => typeof name === 'string')
    .map((name) => name.trim())
    .filter(Boolean))];
  const isAdmin = actorType === 'admin' || actorRole === 'admin';
  const isOwner = actorType === 'vendor' || actorRole === 'owner';
  const isVendorStaff = actorType === 'vendor_staff'
    || actorRole === 'staff'
    || actorRole === 'vendor_staff';
  const kind = isAdmin
    ? 'admin'
    : isOwner
      ? 'vendor-owner'
      : isVendorStaff
        ? 'vendor-staff'
        : actorType === 'customer'
          ? 'customer'
          : 'user';
  const roleLabel = isAdmin
    ? 'Admin'
    : isOwner
      ? 'Vendor (Owner)'
      : isVendorStaff
        ? 'Vendor (Staff)'
        : actorType === 'customer'
          ? 'Customer'
          : actorRole
            ? formatOrderStatus(actorRole)
            : 'User';
  const actorName = String(actor.name || '').trim();
  const hasResolvedActorName = actorName && !isPlaceholderActorName(actorName);
  const name = hasResolvedActorName
    ? actorName
    : isOwner
      ? vendorNames[0] || '—'
      : actorType === 'admin'
        ? 'Admin'
        : '—';

  return {
    kind,
    roleLabel,
    name,
    vendorNames: isOwner ? [] : vendorNames,
  };
}

function getOrderStatusIcon(status) {
  const normalizedStatus = String(status || '').toLowerCase();

  if (normalizedStatus === 'delivered') return PackageCheck;
  if (['shipped', 'out_for_delivery'].includes(normalizedStatus)) {
    return Truck;
  }
  if (['pending', 'placed', 'processing', 'confirmed'].includes(normalizedStatus)) {
    return Clock3;
  }
  return Package;
}

function formatOrderCurrency(value, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

function getOrderAddressText(address) {
  if (!address) return '';

  return [
    address.recipient_name,
    address.address_line1,
    address.address_line2,
    [address.city, address.state, address.postal_code]
      .filter(Boolean)
      .join(', '),
    address.country,
    address.phone,
  ]
    .filter(Boolean)
    .join(', ');
}

function getStatusHistoryNote(note, actorName) {
  if (typeof note !== 'string' || !note.trim()) return '';

  const vendorIdReference =
    /\bby vendor\s+[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/i;
  const replacement = actorName
    && actorName !== '—'
    && !isPlaceholderActorName(actorName)
    ? `by ${actorName}`
    : '';

  return note
    .replace(vendorIdReference, replacement)
    .replace(/\s{2,}/g, ' ')
    .trim();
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
  const [copyFeedback, setCopyFeedback] = useState('');

  const detailItems = orderDetails?.order_items || [];
  const shippingAddress = orderDetails?.shipping_address;
  const profileCustomerName = String(orderDetails?.customer_name || '').trim();
  const addressCustomerName = String(
    shippingAddress?.recipient_name || ''
  ).trim();
  const hasProfileCustomerName = profileCustomerName
    && !['customer', 'unknown', 'unknown user'].includes(
      profileCustomerName.toLowerCase()
    );
  const hasAddressCustomerName = addressCustomerName
    && !['customer', 'unknown', 'unknown user'].includes(
      addressCustomerName.toLowerCase()
    );
  const customerName = hasProfileCustomerName
    ? profileCustomerName
    : hasAddressCustomerName
      ? addressCustomerName
      : '—';
  const customerEmail = orderDetails?.customer_email
    || orderDetails?.customer?.email
    || orderDetails?.email;
  const customerPhone = orderDetails?.customer_phone
    || shippingAddress?.phone
    || orderDetails?.billing_address?.phone;
  const customerContact = [customerEmail, customerPhone]
    .filter(Boolean)
    .join(' | ');
  const itemSubtotal = detailItems.reduce(
    (totalValue, item) => totalValue + Number(item.total_price || 0),
    0
  );
  const currency = orderDetails?.currency || 'INR';

  async function openOrderDetails(order) {
    setSelectedOrder(order);
    setOrderDetails(null);
    setDetailsError('');
    setCopyFeedback('');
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
    setCopyFeedback('');
  }

  async function copyOrderDetail(value, label) {
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopyFeedback(`${label} copied.`);
    } catch (requestError) {
      console.error(`Unable to copy ${label.toLowerCase()}:`, requestError);
      setDetailsError(`Unable to copy ${label.toLowerCase()}.`);
    }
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
      link.download = `Aumveda-Invoice-${order.order_number || orderId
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

      <div className="order-summary-grid">
        <div className="order-summary-card" data-order-status="pending">
          <span className="order-summary-icon"><Clock3 size={19} /></span>
          <div><span>Pending</span><strong>{orderStatusSummary.pending}</strong></div>
        </div>

        <div className="order-summary-card" data-order-status="processing">
          <span className="order-summary-icon"><PackageCheck size={19} /></span>
          <div><span>Processing</span><strong>{orderStatusSummary.processing}</strong></div>
        </div>

        <div className="order-summary-card" data-order-status="shipped">
          <span className="order-summary-icon"><Truck size={19} /></span>
          <div><span>Shipped</span><strong>{orderStatusSummary.shipped}</strong></div>
        </div>

        <div className="order-summary-card" data-order-status="delivered">
          <span className="order-summary-icon"><CheckCircle2 size={19} /></span>
          <div><span>Delivered</span><strong>{orderStatusSummary.delivered}</strong></div>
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
              {formatOrderStatus(value)}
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

      <div className="module-card orders-table-card">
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
                : 'Orders will appear here when customers place them through the Aumveda store.'}
            </p>
          </div>
        ) : (
          <AdminTableWrapper className="table-scroll">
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
                      <td className="admin-name-cell">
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
                                <span
                                  className="order-product-name"
                                  title={orderItem.product_name || 'Product'}
                                >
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

                      <td className="admin-id-cell">
                        <button
                          type="button"
                          className="order-number-button"
                          onClick={() => openOrderDetails(item)}
                          title={item.order_number || item.id}
                          aria-label={`View details for order ${item.order_number || item.id
                            }`}
                        >
                          {item.order_number || item.id}
                        </button>
                      </td>

                      <td className="admin-name-cell">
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

                      <td className="admin-name-cell">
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

                      <td className="order-total-cell admin-number-cell">
                        {item.total_amount == null
                          ? '—'
                          : `₹${Number(
                            item.total_amount
                          ).toLocaleString('en-IN')}`}
                      </td>

                      <td className="admin-status-cell">
                        <span
                          className={`payment-status-badge ${item.payment_status === 'paid'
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

                      <td className="admin-status-cell">
                        <select
                          className={`order-status-select order-status-${item.status || 'placed'}`}
                          value={item.status || 'placed'}
                          disabled={updatingId !== ''}
                          onChange={(event) =>
                            changeStatus(
                              item,
                              event.target.value
                            )
                          }
                          aria-label={`Status for order ${item.order_number || item.id
                            }`}
                        >
                          {item.status &&
                            !statuses.includes(item.status) && (
                              <option value={item.status} disabled>
                                {formatOrderStatus(item.status)}
                              </option>
                            )}
                          {statuses.map((value) => (
                            <option
                              key={value}
                              value={value}
                            >
                              {formatOrderStatus(value)}
                            </option>
                          ))}
                        </select>
                      </td>

                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableWrapper>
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
              <div className="order-modal-title">
                <span className="order-modal-title-icon">
                  <Package size={26} strokeWidth={1.8} />
                </span>
                <div>
                  <h2>Order Details</h2>
                  <p>
                    View order information, items, address and status history.
                  </p>
                </div>
              </div>

              <div className="order-modal-actions">
                {orderDetails?.payment_status === 'paid' && (
                  <button
                    type="button"
                    className="order-invoice-button"
                    onClick={() => handleDownloadInvoice(orderDetails)}
                    disabled={invoiceDownloading}
                  >
                    <Download size={17} aria-hidden="true" />
                    {invoiceDownloading ? 'Downloading…' : 'Download Invoice'}
                  </button>
                )}
                <button
                  type="button"
                  className="order-modal-close"
                  onClick={closeOrderDetails}
                  aria-label="Close order details"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
            </div>

            {detailsLoading && (
              <p className="order-modal-loading">Loading order details...</p>
            )}

            {detailsError && (
              <p className="order-modal-error" role="alert">
                {detailsError}
              </p>
            )}

            {copyFeedback && (
              <p className="order-copy-feedback" role="status">
                {copyFeedback}
              </p>
            )}

            {!detailsLoading && orderDetails && (
              <div className="order-modal-content">
                <div className="order-main-column">
                  <section className="order-overview-card">
                    <div className="order-overview-id">
                      <span className="order-overview-label">Order ID</span>
                      <div className="order-id-value">
                        <strong>
                          {orderDetails.order_number || orderDetails.id || '—'}
                        </strong>
                        <button
                          type="button"
                          className="order-copy-button"
                          onClick={() => copyOrderDetail(
                            orderDetails.order_number || orderDetails.id,
                            'Order ID'
                          )}
                          aria-label="Copy order ID"
                        >
                          <Copy size={16} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="order-placed-date">
                        <CalendarDays size={17} aria-hidden="true" />
                        <div>
                          <span>Placed On</span>
                          <time dateTime={orderDetails.created_at || undefined}>
                            {orderDetails.created_at
                              ? new Date(orderDetails.created_at).toLocaleString(
                                  'en-IN',
                                  {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  }
                                )
                              : '—'}
                          </time>
                        </div>
                      </div>
                    </div>

                    <div className="order-customer-overview">
                      <UserRound size={22} aria-hidden="true" />
                      <div>
                        <span className="order-overview-label">Customer</span>
                        <strong>{customerName}</strong>
                        {customerContact && <p>{customerContact}</p>}
                      </div>
                    </div>
                  </section>

                  <div className="order-metric-grid">
                    <article className="order-metric-card">
                      <span className="order-metric-icon order-metric-icon--status">
                        <Truck size={20} aria-hidden="true" />
                      </span>
                      <div>
                        <span>Current Status</span>
                        <strong
                          className={`order-current-status order-current-status--${String(
                            orderDetails.status || 'unknown'
                          ).toLowerCase().replace(/[^a-z0-9_-]/g, '')}`}
                        >
                          {formatOrderStatus(orderDetails.status || 'unknown')}
                        </strong>
                      </div>
                    </article>

                    <article className="order-metric-card">
                      <span className="order-metric-icon order-metric-icon--payment">
                        <CreditCard size={20} aria-hidden="true" />
                      </span>
                      <div>
                        <span>Payment</span>
                        <strong
                          className={`order-payment-label ${
                            orderDetails.payment_status === 'paid'
                              ? 'is-paid'
                              : ''
                          }`}
                        >
                          {formatOrderStatus(
                            orderDetails.payment_status || 'pending'
                          )}{' '}
                          {orderDetails.payment_method === 'cod'
                            ? 'Cash on delivery'
                            : formatOrderStatus(
                                orderDetails.payment_method || 'online'
                              )}
                        </strong>
                      </div>
                    </article>

                    <article className="order-metric-card">
                      <span className="order-metric-icon order-metric-icon--items">
                        <Package size={20} aria-hidden="true" />
                      </span>
                      <div>
                        <span>Items</span>
                        <strong>{detailItems.length}</strong>
                      </div>
                    </article>

                    <article className="order-metric-card">
                      <span className="order-metric-icon order-metric-icon--total">
                        <BadgeIndianRupee size={20} aria-hidden="true" />
                      </span>
                      <div>
                        <span>Order Total</span>
                        <strong>
                          {formatOrderCurrency(
                            orderDetails.total_amount ?? orderDetails.total,
                            currency
                          )}
                        </strong>
                      </div>
                    </article>
                  </div>

                  <section className="order-items-panel">
                    <h3>Order Items ({detailItems.length})</h3>
                    {detailItems.length > 0 ? (
                      <div className="order-items-table-wrap">
                        <table className="order-items-table">
                          <thead>
                            <tr>
                              <th>Product</th>
                              <th>Price</th>
                              <th>Qty</th>
                              <th>Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detailItems.map((item) => (
                              <tr key={item.id}>
                                <td>
                                  <div className="order-detail-product">
                                    {item.image_url ? (
                                      <img
                                        src={item.image_url}
                                        alt=""
                                        className="order-detail-product-image"
                                      />
                                    ) : (
                                      <span className="order-detail-product-image order-detail-product-placeholder">
                                        <Package size={17} aria-hidden="true" />
                                      </span>
                                    )}
                                    <div>
                                      <strong>
                                        {item.product_name || 'Product'}
                                      </strong>
                                      {item.variant_name && (
                                        <span>{item.variant_name}</span>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  {formatOrderCurrency(
                                    item.unit_price ?? item.total_price,
                                    currency
                                  )}
                                </td>
                                <td>{item.quantity ?? 0}</td>
                                <td>
                                  {formatOrderCurrency(
                                    item.total_price
                                      ?? Number(item.unit_price || 0)
                                        * Number(item.quantity || 0),
                                    currency
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="order-empty-state">
                        No order items available.
                      </p>
                    )}
                  </section>

                  <div className="order-bottom-grid">
                    <section className="order-address-card">
                      <header className="order-card-heading">
                        <div>
                          <span className="order-card-heading-icon">
                            <MapPin size={17} aria-hidden="true" />
                          </span>
                          <h3>Shipping Address</h3>
                        </div>
                        {shippingAddress && (
                          <button
                            type="button"
                            className="order-address-copy-button"
                            onClick={() => copyOrderDetail(
                              getOrderAddressText(shippingAddress),
                              'Address'
                            )}
                          >
                            <Copy size={14} aria-hidden="true" />
                            Copy Address
                          </button>
                        )}
                      </header>
                      {shippingAddress ? (
                        <div className="order-address-content">
                          <strong>
                            {shippingAddress.recipient_name
                              || customerName}
                          </strong>
                          <p>
                            {[
                              shippingAddress.address_line1,
                              shippingAddress.address_line2,
                              [
                                shippingAddress.city,
                                shippingAddress.state,
                                shippingAddress.postal_code,
                              ].filter(Boolean).join(', '),
                              shippingAddress.country,
                            ].filter(Boolean).join(', ')}
                          </p>
                          {shippingAddress.phone && (
                            <p>{shippingAddress.phone}</p>
                          )}
                        </div>
                      ) : (
                        <p className="order-empty-state">
                          No shipping address available.
                        </p>
                      )}
                    </section>

                    <section className="order-summary-card">
                      <header className="order-card-heading">
                        <div>
                          <span className="order-card-heading-icon">
                            <BadgeIndianRupee size={17} aria-hidden="true" />
                          </span>
                          <h3>Order Summary</h3>
                        </div>
                      </header>
                      <div className="order-summary-lines">
                        <p>
                          <span>Items Total</span>
                          <span>
                            {formatOrderCurrency(
                              orderDetails.subtotal ?? itemSubtotal,
                              currency
                            )}
                          </span>
                        </p>
                        <p>
                          <span>Shipping Charges</span>
                          <span>
                            {formatOrderCurrency(orderDetails.shipping, currency)}
                          </span>
                        </p>
                        {Number(orderDetails.discount || 0) > 0 && (
                          <p className="order-summary-discount">
                            <span>
                              Discount
                              {orderDetails.coupon_code
                                ? ` (${orderDetails.coupon_code})`
                                : ''}
                            </span>
                            <span>
                              −{formatOrderCurrency(orderDetails.discount, currency)}
                            </span>
                          </p>
                        )}
                        {Number(orderDetails.tax || 0) > 0 && (
                          <p>
                            <span>Tax</span>
                            <span>
                              {formatOrderCurrency(orderDetails.tax, currency)}
                            </span>
                          </p>
                        )}
                        <p className="order-summary-total">
                          <strong>Order Total</strong>
                          <strong>
                            {formatOrderCurrency(
                              orderDetails.total_amount ?? orderDetails.total,
                              currency
                            )}
                          </strong>
                        </p>
                      </div>
                    </section>
                  </div>

                  {orderDetails.billing_address && (
                    <section className="order-extra-card">
                      <h3>Billing Address</h3>
                      <p>
                        {getOrderAddressText(orderDetails.billing_address)}
                      </p>
                    </section>
                  )}

                  {orderDetails.customer_notes && (
                    <section className="order-extra-card">
                      <h3>Customer Notes</h3>
                      <p>{orderDetails.customer_notes}</p>
                    </section>
                  )}
                </div>

                <aside className="order-history-panel">
                  <header className="order-history-heading">
                    <span className="order-history-heading-icon">
                      <Layers3 size={23} aria-hidden="true" />
                    </span>
                    <div>
                      <h3>Order Status History</h3>
                      <p>
                        Track all status changes, who made the change and when.
                      </p>
                    </div>
                  </header>

                  {(orderDetails.status_history || []).length ? (
                    <div className="order-status-history">
                      {orderDetails.status_history.map((event) => {
                        const StatusIcon = getOrderStatusIcon(event.status);
                        const attribution = getStatusHistoryAttribution(event);
                        const ActorIcon = attribution.kind === 'vendor-owner'
                          ? Store
                          : attribution.kind === 'vendor-staff'
                            ? UsersRound
                            : UserRound;
                        const statusToken = String(event.status || 'unknown')
                          .toLowerCase()
                          .replace(/[^a-z0-9_-]/g, '');
                        const historyNote = getStatusHistoryNote(
                          event.notes,
                          attribution.name
                        );
                        const eventDate = event.created_at
                          ? new Date(event.created_at).toLocaleString(
                              'en-IN',
                              {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              }
                            )
                          : '—';

                        return (
                          <article
                            className="order-status-event"
                            data-status={statusToken}
                            key={event.id}
                          >
                            <span
                              className="order-status-marker"
                              aria-hidden="true"
                            >
                              <StatusIcon size={17} strokeWidth={2} />
                            </span>
                            <div className="order-status-card">
                              <div className="order-status-transition">
                                <strong>
                                  {formatOrderStatus(
                                    event.previous_status || 'created'
                                  )}
                                </strong>
                                <ArrowRight size={16} aria-hidden="true" />
                                <span className="order-status-value">
                                  {formatOrderStatus(
                                    event.status || 'unknown'
                                  )}
                                </span>
                              </div>
                              {historyNote && (
                                <p className="order-status-note">
                                  {historyNote}
                                </p>
                              )}
                              <div className="order-status-meta">
                                <div className="order-status-actor">
                                  <ActorIcon
                                    size={19}
                                    aria-hidden="true"
                                  />
                                  <div>
                                    <span
                                      className={`order-status-role order-status-role--${attribution.kind}`}
                                    >
                                      {attribution.roleLabel}
                                    </span>
                                    <strong>{attribution.name}</strong>
                                    {attribution.vendorNames.length > 0 && (
                                      <span className="order-status-vendor">
                                        Vendor: {attribution.vendorNames.join(', ')}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <time
                                  className="order-status-time"
                                  dateTime={event.created_at || undefined}
                                >
                                  <CalendarDays size={17} aria-hidden="true" />
                                  <span>{eventDate}</span>
                                </time>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="order-empty-state">
                      No status changes have been recorded.
                    </p>
                  )}
                </aside>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        .orders-page .order-summary-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin: 0;
        }

        .orders-page .order-summary-card {
          position: relative;
          display: flex;
          min-height: 58px;
          flex-direction: row;
          align-items: center;
          justify-content: flex-start;
          gap: 10px;
          padding: 9px 12px;
          overflow: hidden;
          background: #ffffff;
          border: 1px solid #e3e9e0;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(20, 63, 44, 0.025);
        }

        .orders-page .order-summary-card span {
          display: block;
          color: #788a7c;
          font-size: 12px;
          font-weight: 600;
        }

        .orders-page .order-summary-card strong {
          color: #1c4935;
          font-family: Georgia, "Times New Roman", serif;
          font-size: 21px;
          font-weight: 600;
          line-height: 1;
        }

        .orders-page .module-toolbar {
          display: grid;
          grid-template-columns: auto minmax(180px, 1fr) minmax(140px, 0.75fr) minmax(170px, 0.9fr);
          justify-content: stretch;
          align-items: center;
          gap: 9px;
          padding: 0;
          background: transparent;
        }

        .orders-page .module-toolbar > span {
          color: #496052;
          font-size: 12px;
          font-weight: 600;
        }

        .orders-page .orders-count {
          display: inline-flex;
          align-items: center;
          min-height: 36px;
          white-space: nowrap;
        }

        .orders-page .module-toolbar input,
        .orders-page .module-toolbar select {
          width: 100%;
          min-width: 0;
          min-height: 36px;
          background-color: #fff;
          border-color: #E5EBE4;
          border-radius: 9px;
          box-shadow: 0 2px 6px rgba(18, 61, 43, 0.03);
        }

        .orders-page .module-toolbar input:hover,
        .orders-page .module-toolbar select:hover {
          border-color: #a9c7a6;
        }

        .orders-page .orders-table-card {
          width: 100%;
          min-width: 0;
        }

        .orders-page .table-scroll {
          width: 100%;
          max-width: 100%;
          border-top: 1px solid #edf3ec;
          overflow-x: auto;
          overflow-y: hidden;
          -webkit-overflow-scrolling: touch;
        }

        .orders-page .table-scroll .data-table {
          width: 100%;
          min-width: 1140px;
          table-layout: fixed;
          border-collapse: separate;
          border-spacing: 0;
        }

        .orders-page .data-table th,
        .orders-page .data-table td {
          padding: 8px 9px;
          vertical-align: middle;
          overflow-wrap: normal;
        }

        .orders-page .data-table th:nth-child(1),
        .orders-page .data-table td:nth-child(1) {
          width: 20%;
        }

        .orders-page .data-table th:nth-child(2),
        .orders-page .data-table td:nth-child(2) {
          width: 16%;
        }

        .orders-page .data-table th:nth-child(3),
        .orders-page .data-table td:nth-child(3) {
          width: 13%;
        }

        .orders-page .data-table th:nth-child(4),
        .orders-page .data-table td:nth-child(4) {
          width: 11%;
        }

        .orders-page .data-table th:nth-child(5),
        .orders-page .data-table td:nth-child(5) {
          width: 7%;
        }

        .orders-page .data-table th:nth-child(6),
        .orders-page .data-table td:nth-child(6) {
          width: 12%;
        }

        .orders-page .data-table th:nth-child(7),
        .orders-page .data-table td:nth-child(7) {
          width: 8%;
        }

        .orders-page .data-table th:nth-child(8),
        .orders-page .data-table td:nth-child(8) {
          width: 13%;
          white-space: nowrap;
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

        .orders-page .data-table select.order-status-select {
          appearance: none !important;
          -webkit-appearance: none !important;
          display: inline-block !important;
          field-sizing: content;
          width: auto !important;
          min-width: 0 !important;
          max-width: 100% !important;
          padding: 5px 22px 5px 11px !important;
          border-radius: 9999px !important;
          font-size: 11.5px !important;
          font-weight: 600 !important;
          letter-spacing: 0.2px !important;
          cursor: pointer !important;
          min-height: 28px !important;
          height: 28px !important;
          line-height: 16px !important;
          text-align: left !important;
          white-space: nowrap !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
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

        .orders-page .data-table tbody tr:hover {
          background: #f9fcf8;
        }

        .orders-page .order-products-cell {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 140px;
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
          width: 28px;
          height: 28px;
          flex: 0 0 28px;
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

        .order-status-history {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .order-status-event {
          --history-accent: #6d28d9;
          --history-border: #e9d5ff;
          --history-surface: #faf5ff;
          position: relative;
          display: grid;
          grid-template-columns: 32px minmax(0, 1fr);
          gap: 10px;
          align-items: stretch;
        }

        .order-status-event[data-status='placed'],
        .order-status-event[data-status='pending'] {
          --history-accent: #16a34a;
          --history-border: #bbf7d0;
          --history-surface: #f0fdf4;
        }

        .order-status-event[data-status='processing'],
        .order-status-event[data-status='confirmed'] {
          --history-accent: #2563eb;
          --history-border: #bfdbfe;
          --history-surface: #eff6ff;
        }

        .order-status-event[data-status='shipped'],
        .order-status-event[data-status='out_for_delivery'] {
          --history-accent: #d97706;
          --history-border: #fed7aa;
          --history-surface: #fff7ed;
        }

        .order-status-event[data-status='cancelled'],
        .order-status-event[data-status='returned'] {
          --history-accent: #dc2626;
          --history-border: #fecaca;
          --history-surface: #fef2f2;
        }

        .order-status-event:not(:last-child)::after {
          position: absolute;
          top: 34px;
          bottom: -13px;
          left: 15px;
          width: 2px;
          background: #e5e7eb;
          content: '';
        }

        .order-status-marker {
          z-index: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: var(--history-accent);
          color: #fff;
        }

        .order-status-card {
          min-width: 0;
          padding: 14px 16px;
          border: 1px solid var(--history-border);
          border-radius: 14px;
          background: var(--history-surface);
        }

        .order-status-transition {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 7px;
          color: #172033;
          font-size: 15px;
        }

        .order-status-transition > svg {
          color: #6b7280;
        }

        .order-status-value {
          padding: 4px 9px;
          border-radius: 999px;
          background: #fff;
          color: var(--history-accent);
          font-weight: 700;
        }

        .order-status-actor {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-top: 12px;
        }

        .order-status-role {
          display: inline-flex;
          align-items: center;
          padding: 4px 9px;
          border-radius: 999px;
          background: #ede9fe;
          color: #6d28d9;
          font-size: 12px;
          font-weight: 700;
        }

        .order-status-role--vendor-owner {
          background: #dbeafe;
          color: #1d4ed8;
        }

        .order-status-role--vendor-staff {
          background: #ffedd5;
          color: #c2410c;
        }

        .order-status-role--customer,
        .order-status-role--user {
          background: #f3f4f6;
          color: #4b5563;
        }

        .order-status-actor > strong {
          color: #172033;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .order-status-card .order-status-entity,
        .order-status-card .order-status-vendor {
          margin: 8px 0 0;
          color: #536057;
          font-size: 13px;
        }

        .order-status-vendor > span {
          font-weight: 700;
        }

        .order-status-time {
          display: block;
          margin-top: 10px;
          color: #526157;
          font-size: 12px;
          text-align: right;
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
          font-family: Georgia, "Times New Roman", serif;
          font-size: 20px;
          font-weight: 600;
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
            gap: 8px;
            margin: 0;
          }

          .orders-page .order-summary-card {
            min-height: 58px;
            padding: 9px 10px;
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

        .order-modal {
          max-width: 1160px;
          max-height: 92vh;
          border: 1px solid #e8e5f7;
          border-radius: 18px;
        }

        .order-modal-header {
          align-items: center;
          padding: 12px 20px;
          border-color: #efedfa;
        }

        .order-modal-title {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 16px;
        }

        .order-modal-title-icon,
        .order-history-heading-icon {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          width: 52px;
          height: 52px;
          border-radius: 14px;
          background: #f0eaff;
          color: #6925f5;
        }

        .order-modal-header h2 {
          margin: 0 0 4px;
          color: #10152b;
          font-size: 22px;
          font-weight: 750;
        }

        .order-modal-header p {
          color: #46516d;
          font-size: 13px;
        }

        .order-modal-actions {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 12px;
        }

        .order-invoice-button,
        .order-address-copy-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 1px solid #a477ff;
          border-radius: 9px;
          background: #fff;
          color: #6424eb;
          font-weight: 700;
          cursor: pointer;
        }

        .order-invoice-button {
          min-height: 40px;
          padding: 0 14px;
          font-size: 13px;
        }

        .order-invoice-button:disabled {
          cursor: wait;
          opacity: 0.65;
        }

        .order-modal-close {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          border: 1px solid #e5e7ef;
          border-radius: 10px;
          color: #525c74;
        }

        .order-modal-content {
          display: grid;
          grid-template-columns: minmax(0, 1.48fr) minmax(360px, 1fr);
          align-items: start;
          gap: 16px;
          padding: 0 20px 20px;
        }

        .order-main-column {
          display: grid;
          min-width: 0;
          align-content: start;
          gap: 12px;
        }

        .order-overview-card {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 0.82fr);
          min-height: 108px;
          padding: 16px 20px;
          border: 1px solid #e5e2f5;
          border-radius: 14px;
          background: #faf9ff;
        }

        .order-overview-id {
          min-width: 0;
          padding-right: 18px;
          border-right: 1px solid #e3e1ef;
        }

        .order-overview-label {
          display: block;
          margin-bottom: 4px;
          color: #46516d;
          font-size: 12px;
          font-weight: 600;
        }

        .order-id-value {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 8px;
        }

        .order-id-value > strong {
          min-width: 0;
          overflow-wrap: anywhere;
          color: #10152b;
          font-size: 16px;
          font-weight: 750;
        }

        .order-copy-button {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: #53607e;
          cursor: pointer;
        }

        .order-copy-button:hover {
          background: #eee9ff;
          color: #6424eb;
        }

        .order-placed-date {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-top: 8px;
          color: #53607e;
        }

        .order-placed-date > div {
          display: grid;
          gap: 2px;
        }

        .order-placed-date span {
          font-size: 11px;
        }

        .order-placed-date time {
          color: #171d32;
          font-size: 12px;
        }

        .order-customer-overview {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 12px;
          padding-left: 20px;
          color: #53607e;
        }

        .order-customer-overview > div {
          min-width: 0;
        }

        .order-customer-overview strong {
          display: block;
          overflow-wrap: anywhere;
          color: #10152b;
          font-size: 15px;
        }

        .order-customer-overview p {
          margin: 4px 0 0;
          overflow-wrap: anywhere;
          color: #46516d;
          font-size: 12px;
        }

        .order-metric-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }

        .order-metric-card {
          display: flex;
          min-width: 0;
          min-height: 70px;
          align-items: center;
          gap: 9px;
          padding: 10px;
          border: 1px solid #e5e2f5;
          border-radius: 13px;
          background: #fff;
          box-shadow: 0 2px 8px rgba(32, 24, 80, 0.04);
        }

        .order-metric-icon {
          display: inline-flex;
          flex: 0 0 38px;
          align-items: center;
          justify-content: center;
          width: 38px;
          height: 38px;
          border-radius: 11px;
          background: #f1ecff;
          color: #6828ee;
        }

        .order-metric-card > div {
          display: grid;
          min-width: 0;
          gap: 5px;
        }

        .order-metric-card > div > span {
          color: #46516d;
          font-size: 11px;
          font-weight: 600;
        }

        .order-metric-card > div > strong {
          color: #10152b;
          font-size: 16px;
          font-weight: 750;
        }

        .order-metric-card .order-current-status,
        .order-metric-card .order-payment-label {
          width: fit-content;
          max-width: 100%;
          padding: 4px 8px;
          overflow: hidden;
          border-radius: 999px;
          background: #e4f7e9;
          color: #16803a;
          font-size: 12px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .order-metric-card .order-current-status--cancelled,
        .order-metric-card .order-current-status--returned {
          background: #fff0ef;
          color: #c24134;
        }

        .order-metric-card .order-payment-label:not(.is-paid) {
          background: #fff5dc;
          color: #9a6700;
        }

        .order-items-panel,
        .order-address-card,
        .order-modal .order-summary-card,
        .order-history-panel,
        .order-extra-card {
          min-width: 0;
          border: 1px solid #e5e2f5;
          border-radius: 14px;
          background: #fff;
          box-shadow: 0 2px 8px rgba(32, 24, 80, 0.035);
        }

        .order-items-panel {
          padding: 12px;
        }

        .order-items-panel > h3 {
          margin: 0 0 10px;
          color: #10152b;
          font-size: 16px;
        }

        .order-items-table-wrap {
          overflow-x: auto;
        }

        .order-items-table {
          width: 100%;
          border-collapse: collapse;
          color: #171d32;
          font-size: 12px;
        }

        .order-items-table th {
          padding: 8px 10px;
          background: #f6f5fb;
          color: #293149;
          font-size: 11px;
          font-weight: 700;
          text-align: left;
        }

        .order-items-table th:not(:first-child),
        .order-items-table td:not(:first-child) {
          text-align: right;
          white-space: nowrap;
        }

        .order-items-table td {
          padding: 8px 10px;
          border-bottom: 1px solid #eeedf3;
        }

        .order-items-table tbody tr:last-child td {
          border-bottom: 0;
        }

        .order-detail-product {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 10px;
        }

        .order-detail-product-image {
          display: inline-flex;
          flex: 0 0 40px;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          border: 1px solid #eceaf2;
          border-radius: 8px;
          background: #fafafa;
          color: #73806f;
          object-fit: cover;
        }

        .order-detail-product > div {
          display: grid;
          min-width: 0;
          gap: 3px;
        }

        .order-detail-product strong {
          overflow-wrap: anywhere;
          color: #10152b;
          font-size: 12px;
        }

        .order-detail-product span:not(.order-detail-product-image) {
          color: #626b81;
          font-size: 11px;
        }

        .order-items-table td:first-child {
          font-weight: 600;
        }

        .order-bottom-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 0.82fr);
          gap: 12px;
        }

        .order-address-card,
        .order-modal .order-summary-card {
          padding: 12px;
        }

        .order-card-heading {
          display: flex;
          min-height: 28px;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 10px;
        }

        .order-card-heading > div {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 8px;
        }

        .order-card-heading-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 25px;
          height: 25px;
          border-radius: 7px;
          background: #f1ecff;
          color: #6828ee;
        }

        .order-card-heading h3 {
          margin: 0;
          color: #10152b;
          font-size: 14px;
          font-weight: 750;
        }

        .order-address-copy-button {
          flex: 0 0 auto;
          min-height: 30px;
          padding: 0 8px;
          border-color: #d7c8ff;
          font-size: 10px;
        }

        .order-address-content {
          padding-left: 6px;
        }

        .order-address-content > strong {
          color: #171d32;
          font-size: 13px;
        }

        .order-address-content > p {
          margin: 7px 0 0;
          color: #46516d;
          font-size: 12px;
          line-height: 1.45;
          overflow-wrap: anywhere;
        }

        .order-modal .order-summary-card {
          display: block;
          min-height: 0;
          overflow: visible;
          border-color: #e5e2f5;
          box-shadow: 0 2px 8px rgba(32, 24, 80, 0.035);
        }

        .order-summary-lines p {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          margin: 8px 0;
          color: #46516d;
          font-size: 12px;
        }

        .order-summary-lines p > span:last-child {
          color: #171d32;
          font-weight: 600;
          white-space: nowrap;
        }

        .order-summary-lines .order-summary-discount,
        .order-summary-lines .order-summary-discount > span:last-child {
          color: #16803a;
        }

        .order-summary-lines .order-summary-total {
          margin: 10px -2px 0;
          padding: 9px 10px;
          border-radius: 8px;
          background: #eee8ff;
          color: #37128e;
          font-size: 14px;
        }

        .order-summary-lines .order-summary-total strong:last-child {
          white-space: nowrap;
        }

        .order-history-panel {
          position: sticky;
          top: 10px;
          max-height: calc(92vh - 90px);
          padding: 14px 12px;
          overflow-y: auto;
        }

        .order-history-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 14px;
        }

        .order-history-heading-icon {
          width: 46px;
          height: 46px;
          border-radius: 12px;
        }

        .order-history-heading h3 {
          margin: 0 0 3px;
          color: #10152b;
          font-size: 17px;
          font-weight: 750;
        }

        .order-history-heading p {
          margin: 0;
          color: #46516d;
          font-size: 11px;
          line-height: 1.4;
        }

        .order-status-history {
          gap: 10px;
        }

        .order-status-event {
          grid-template-columns: 30px minmax(0, 1fr);
          gap: 8px;
        }

        .order-status-event:not(:last-child)::after {
          top: 32px;
          bottom: -11px;
          left: 14px;
        }

        .order-status-marker {
          width: 30px;
          height: 30px;
        }

        .order-status-card {
          padding: 11px 12px;
          border-radius: 13px;
        }

        .order-status-transition {
          gap: 6px;
          font-size: 13px;
        }

        .order-status-value {
          padding: 3px 8px;
          border-radius: 999px;
        }

        .order-status-note {
          margin: 7px 0 9px;
          color: #37415b;
          font-size: 11px;
          line-height: 1.4;
        }

        .order-status-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-top: 10px;
        }

        .order-status-actor {
          min-width: 0;
          align-items: flex-start;
          gap: 8px;
          margin-top: 0;
          color: var(--history-accent);
        }

        .order-status-actor > div {
          display: grid;
          min-width: 0;
          justify-items: start;
          gap: 3px;
        }

        .order-status-role {
          padding: 3px 8px;
          font-size: 10px;
        }

        .order-status-actor > div > strong {
          color: #10152b;
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .order-status-vendor {
          color: #52607a;
          font-size: 10px;
          line-height: 1.3;
          overflow-wrap: anywhere;
        }

        .order-status-time {
          display: flex;
          flex: 0 0 auto;
          align-items: flex-start;
          gap: 6px;
          max-width: 116px;
          margin-top: 0;
          padding-left: 9px;
          border-left: 1px solid #e1deec;
          color: #46516d;
          font-size: 10px;
          text-align: left;
        }

        .order-status-time > svg {
          flex: 0 0 auto;
          color: #52607a;
        }

        .order-status-time > span {
          line-height: 1.4;
        }

        .order-extra-card {
          padding: 12px 14px;
        }

        .order-extra-card h3 {
          margin: 0 0 6px;
          color: #10152b;
          font-size: 13px;
        }

        .order-extra-card p,
        .order-empty-state {
          margin: 0;
          color: #53607e;
          font-size: 12px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .order-modal-loading,
        .order-modal-error,
        .order-copy-feedback {
          margin: 10px 20px;
          font-size: 13px;
        }

        .order-modal-loading,
        .order-copy-feedback {
          color: #46516d;
        }

        .order-modal-error {
          color: #b42318;
        }

        @media (max-width: 900px) {
          .order-modal-content {
            grid-template-columns: minmax(0, 1fr);
          }

          .order-history-panel {
            position: static;
            max-height: none;
          }
        }

        @media (max-width: 600px) {
          .order-modal-overlay {
            align-items: flex-start;
            padding: 8px;
          }

          .order-modal {
            max-height: calc(100vh - 16px);
            border-radius: 14px;
          }

          .order-modal-header {
            align-items: flex-start;
            gap: 8px;
            padding: 12px;
          }

          .order-modal-title {
            gap: 9px;
          }

          .order-modal-title-icon {
            width: 40px;
            height: 40px;
          }

          .order-modal-header h2 {
            font-size: 18px;
          }

          .order-modal-header p {
            font-size: 11px;
          }

          .order-modal-actions {
            gap: 5px;
          }

          .order-invoice-button {
            width: 38px;
            min-width: 38px;
            padding: 0;
            overflow: hidden;
            font-size: 0;
          }

          .order-modal-close {
            width: 36px;
            height: 38px;
          }

          .order-modal-content {
            gap: 12px;
            padding: 0 12px 14px;
          }

          .order-overview-card {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
            padding: 13px;
          }

          .order-overview-id {
            padding: 0 0 10px;
            border-right: 0;
            border-bottom: 1px solid #e3e1ef;
          }

          .order-customer-overview {
            padding-left: 0;
          }

          .order-metric-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .order-bottom-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .order-status-meta {
            align-items: flex-start;
          }

          .order-status-time {
            max-width: 108px;
          }
        }
      `}</style>
    </section>
  );
}