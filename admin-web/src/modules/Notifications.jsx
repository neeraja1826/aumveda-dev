
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Eye,
  Mail,
  ShoppingBag,
  Store,
  Package,
  CreditCard,
  RotateCcw,
  Truck,
  LifeBuoy,
  CheckCheck,
  RefreshCw,
  Trash2,
} from 'lucide-react';

import { AyurvedicHeroBanner } from '../components/AyurvedicDoodles.jsx';

import {
  getAdminNotifications,
  getAdminUnreadCount,
  markAllAdminNotificationsRead,
} from '../services/adminService.js';
import { Link } from 'react-router-dom';

const notificationIcons = {
  new_order: ShoppingBag,
  new_vendor: Store,
  new_product: Package,
  new_payment: CreditCard,
  new_return: RotateCcw,
  order: ShoppingBag,
  orders: ShoppingBag,
  payment: CreditCard,
  payments: CreditCard,
  vendor_payout: CreditCard,
  vendor_payouts: CreditCard,
  payout: CreditCard,
  refund: RotateCcw,
  refunds: RotateCcw,
  return_request: RotateCcw,
  return_requests: RotateCcw,
  product: Package,
  products: Package,
  vendor_product: Package,
  vendor_products: Package,
  vendor_product_updated: Package,
  product_deletion_request: Trash2,
  product_deletion_requests: Trash2,
  product_variant: Package,
  product_variants: Package,
  shipment: Truck,
  shipments: Truck,
  support_ticket: LifeBuoy,
  support_tickets: LifeBuoy,
};

const formatDate = (value) => {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatNotificationType = (value) =>
  (value || 'general').replaceAll('_', ' ');

function getNotificationGroup(item) {
  const type = `${item.notification_type || ''} ${item.reference_type || ''}`
    .toLowerCase();

  if (/order|shipment|return|refund/.test(type)) return 'orders';
  if (/product|inventory/.test(type)) return 'products';
  if (/vendor|payout/.test(type)) return 'vendors';
  return 'system';
}

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [markingAll, setMarkingAll] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');

  const [reload, setReload] = useState(0);


  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [notificationResult, countResult] = await Promise.all([
        getAdminNotifications({
          limit: 100,
          offset: 0,
        }),
        getAdminUnreadCount(),
      ]);

      const notificationItems = Array.isArray(notificationResult)
        ? notificationResult
        : notificationResult?.items || [];

      setItems(notificationItems);
      setTotal(notificationResult?.total ?? notificationItems.length);
      setUnreadCount(countResult?.unread_count ?? 0);
    } catch (requestError) {
      setError(
        requestError.message || 'Unable to load notifications.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, reload]);

  async function handleMarkAllAsRead() {
    if (!unreadCount || markingAll) return;

    setMarkingAll(true);
    setError('');
    setSuccess('');

    try {
      await markAllAdminNotificationsRead();

      setSuccess('All notifications marked as read.');
      await loadNotifications();

    } catch (requestError) {
      setError(
        requestError.message || 'Unable to mark notifications as read.'
      );
    } finally {
      setMarkingAll(false);
    }
  }

  const readCount = items.filter((item) => item.is_read).length;
  const filterOptions = [
    { id: 'all', label: 'All', count: total },
    { id: 'unread', label: 'Unread', count: unreadCount },
    ...['orders', 'products', 'vendors', 'system'].map((id) => ({
      id,
      label: id[0].toUpperCase() + id.slice(1),
      count: items.filter((item) => getNotificationGroup(item) === id).length,
    })),
  ];
  const filteredItems = items.filter((item) => {
    if (activeFilter === 'unread') return !item.is_read;
    if (activeFilter === 'all') return true;
    return getNotificationGroup(item) === activeFilter;
  });

  return (
    <section className="module-page notifications-page">
      {/* Page Header */}
      <AyurvedicHeroBanner
        eyebrow="AUMVEDA ADMIN UPDATES"
        title="Notifications"
        description="Stay updated with important orders, vendors, products, payments and store activities."
        badgeText={`${unreadCount} Unread`}
        doodle="leaf"
      >
        <button
          type="button"
          className="primary-button"
          onClick={() => {
            setSuccess('');
            setReload((current) => current + 1);
          }}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </AyurvedicHeroBanner>

      {/* Summary Cards */}
      <div className="notification-summary">
        <div className="notification-stat">
          <span className="notification-stat-icon">
            <Bell size={18} />
          </span>
          <div className="notification-stat-copy">
            <span>Total Notifications</span>
            <strong>{total}</strong>
          </div>
        </div>

        <div className="notification-stat">
          <span className="notification-stat-icon">
            <Mail size={18} />
          </span>
          <div className="notification-stat-copy">
            <span>Unread Notifications</span>
            <strong>{unreadCount}</strong>
          </div>
        </div>

        <div className="notification-stat">
          <span className="notification-stat-icon">
            <Eye size={18} />
          </span>
          <div className="notification-stat-copy">
            <span>Read on This Page</span>
            <strong>{readCount}</strong>
          </div>
        </div>
      </div>

      <div className="notification-toolbar">
        <div className="notification-filters" role="group" aria-label="Filter notifications">
          {filterOptions.map(({ id, label, count }) => (
            <button
              key={id}
              type="button"
              className={`notification-filter${activeFilter === id ? ' active' : ''}`}
              aria-pressed={activeFilter === id}
              onClick={() => setActiveFilter(id)}
            >
              {label} <span>({count})</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="notification-mark-all"
          onClick={handleMarkAllAsRead}
          disabled={!unreadCount || markingAll}
        >
          <CheckCheck size={15} />
          {markingAll ? 'Updating...' : 'Mark all as read'}
        </button>
      </div>

      {/* Notifications List */}
      <div className="module-card notification-list-card">

        {/* Success Message */}
        {success && (
          <div className="notification-success" role="status">
            {success}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="error-state" role="alert">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="loading-state">
            Loading notifications...
          </div>
        ) : filteredItems.length === 0 ? (
          /* Empty State */
          <div className="notification-empty">
            <div className="notification-empty-icon">
              <Bell size={30} />
            </div>

            <strong>
              {items.length ? 'No notifications in this filter' : 'No notifications found'}
            </strong>

            <span>
              Notifications will appear here when admin events are generated.
            </span>
          </div>
        ) : (
          /* Notification Items */
          <div className="notification-list">
            {filteredItems.map((item) => {
              const Icon =
                notificationIcons[item.reference_type] ||
                notificationIcons[item.notification_type] ||
                Bell;

              return (
                <Link
                  key={item.id}
                  to={`/admin/notifications/${encodeURIComponent(item.id)}`}
                  state={{ notification: item }}
                  className={`notification-item ${
                    item.is_read ? 'read' : 'unread'
                  } notification-item-clickable`}
                  aria-label={[
                    item.title || 'Notification',
                    item.is_read ? null : 'Unread',
                    item.message,
                    item.vendor_name
                      ? `Vendor ${item.vendor_name}`
                      : null,
                    formatDate(item.created_at),
                    'Open notification details',
                  ].filter(Boolean).join('. ')}
                >
                  <div className="notification-icon">
                    <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                  </div>

                  <div className="notification-content">
                    <div className="notification-heading">
                      <strong>{item.title || 'Notification'}</strong>

                      {!item.is_read && (
                        <span
                          className="notification-unread-dot"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <p>{item.message || 'No message available.'}</p>

                    <div className="notification-meta">
                      <span className="notification-type">
                        {formatNotificationType(item.notification_type)}
                      </span>

                      {item.vendor_name && (
                        <span className="notification-vendor">
                          Vendor: {item.vendor_name}
                        </span>
                      )}

                      <span className="notification-date">
                        {formatDate(item.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="notification-actions">
                    <span className="notification-open-hint">
                      Open details
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
.notification-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  flex-shrink: 0;
}

.notification-item-clickable {
  cursor: pointer;
  color: inherit;
  text-decoration: none;
}

.notification-open-hint {
  color: #718582;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.notification-vendor {
  color: #526461;
  font-size: 12px;
  font-weight: 600;
}

@media (max-width: 768px) {
  .notification-actions {
    width: 100%;
    margin-left: 0;
    justify-content: flex-end;
  }
}
`}</style>
    </section>
  );
}