
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Activity,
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
  getAdminActivity,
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

function formatActivityValue(value) {
  if (!value || typeof value !== 'object') return '';

  if (value.status !== undefined && Object.keys(value).length === 1) {
    return String(value.status).replaceAll('_', ' ');
  }

  return Object.entries(value)
    .map(([key, item]) =>
      `${key.replaceAll('_', ' ')}: ${String(item)}`
    )
    .join(' · ');
}

function getActivityGroup(item) {
  const activityType = String(item.activity_type || '').toLowerCase();
  const actorType = String(item.actor?.type || '').toLowerCase();

  if (
    /order_status_changed|order_item_status_changed|vendor_order_action/.test(
      activityType
    )
  ) {
    return 'orders';
  }

  if (!['vendor', 'vendor_staff'].includes(actorType)) return null;
  if (/product|inventory/.test(activityType)) return 'products';
  if (/team|staff|permission|role|security/.test(activityType)) return 'team';
  return 'other';
}

function getNotificationGroup(item) {
  const type = `${item.notification_type || ''} ${item.reference_type || ''}`
    .toLowerCase();
  const content = `${item.title || ''} ${item.message || ''}`.toLowerCase();

  if (/order(?: item)? status changed/.test(content)) return 'orders';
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
  const [activeView, setActiveView] = useState('notifications');
  const [activityItems, setActivityItems] = useState([]);
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [activityFilter, setActivityFilter] = useState('all');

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

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    setActivityError('');

    try {
      const result = await getAdminActivity({
        limit: 100,
        offset: 0,
      });
      setActivityItems(result?.items || []);
      setActivityTotal(result?.total || 0);
    } catch (requestError) {
      setActivityError(
        requestError.message || 'Unable to load activity.'
      );
    } finally {
      setActivityLoading(false);
    }
  }, []);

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
  const activityFilterOptions = [
    { id: 'all', label: 'All activity', count: activityItems.length },
    {
      id: 'vendor',
      label: 'Vendor actions',
      count: activityItems.filter((item) => {
        const group = getActivityGroup(item);
        return group && group !== 'orders';
      }).length,
    },
    ...[
      { id: 'products', label: 'Products' },
      { id: 'team', label: 'Staff & permissions' },
      { id: 'other', label: 'Other vendor requests' },
    ].map(({ id, label }) => ({
      id,
      label,
      count: activityItems.filter((item) => getActivityGroup(item) === id).length,
    })),
  ];
  const filteredActivityItems = activityItems.filter((item) => {
    if (activityFilter === 'all') return true;
    const group = getActivityGroup(item);
    if (activityFilter === 'vendor') return group && group !== 'orders';
    return group === activityFilter;
  });

  return (
    <section className="module-page notifications-page">
      {/* Page Header */}
      <AyurvedicHeroBanner
        eyebrow="AUMVEDA ADMIN UPDATES"
        title={activeView === 'activity' ? 'Activity Log' : 'Notifications'}
        description="Review activity and important updates across orders, vendors, products and payments."
        badgeText={`${unreadCount} Unread`}
        doodle="leaf"
      >
        <button
          type="button"
          className="primary-button"
          onClick={() => {
            setSuccess('');
            if (activeView === 'activity') {
              loadActivity();
            } else {
              setReload((current) => current + 1);
            }
          }}
          disabled={activeView === 'activity' ? activityLoading : loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </AyurvedicHeroBanner>

      <div className="notification-toolbar">
        <div className="notification-filters" role="group" aria-label="Choose activity view">
          {[
            { id: 'notifications', label: 'Notifications' },
            { id: 'activity', label: 'Activity Log' },
          ].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={`notification-filter${activeView === id ? ' active' : ''}`}
              aria-pressed={activeView === id}
              onClick={() => {
                setActiveView(id);
                if (id === 'activity') loadActivity();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div
        className="notification-summary"
        style={{ display: activeView === 'notifications' ? undefined : 'none' }}
      >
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

      <div
        className="notification-toolbar"
        style={{ display: activeView === 'notifications' ? undefined : 'none' }}
      >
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
      <div
        className="module-card notification-list-card"
        style={{ display: activeView === 'notifications' ? undefined : 'none' }}
      >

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

      {activeView === 'activity' && (
        <>
          <div className="notification-toolbar">
            <div
              className="notification-filters"
              role="group"
              aria-label="Filter activity"
            >
              {activityFilterOptions.map(({ id, label, count }) => (
                <button
                  key={id}
                  type="button"
                  className={`notification-filter${activityFilter === id ? ' active' : ''}`}
                  aria-pressed={activityFilter === id}
                  onClick={() => setActivityFilter(id)}
                >
                  {label} <span>({count})</span>
                </button>
              ))}
            </div>
          </div>
          <div className="module-card notification-list-card">
            {activityLoading ? (
              <div className="loading-state">Loading activity...</div>
            ) : activityError ? (
              <div className="error-state" role="alert">{activityError}</div>
            ) : filteredActivityItems.length === 0 ? (
              <div className="notification-empty">
                <div className="notification-empty-icon">
                  <Activity size={30} />
                </div>
                <strong>
                  {activityItems.length
                    ? 'No activity in this filter'
                    : 'No activity recorded'}
                </strong>
                <span>
                  Product, staff, permissions and other vendor activity will appear here.
                </span>
              </div>
            ) : (
              <div className="notification-list">
                {filteredActivityItems.map((item) => {
                  const vendorNames = (item.vendors || [])
                    .map((vendor) => vendor.name)
                    .filter(Boolean);
                  const vendorName = vendorNames.join(', ')
                    || item.vendor?.name;
                  const oldValue = formatActivityValue(item.old_value);
                  const newValue = formatActivityValue(item.new_value);
                  const activityTitle = (item.activity_type || 'activity')
                    .replaceAll('_', ' ')
                    .replace(/\b\w/g, (letter) => letter.toUpperCase());

                  return (
                    <article className="notification-item" key={item.id}>
                      <div className="notification-icon">
                        <Activity size={19} aria-hidden="true" />
                      </div>
                      <div className="notification-content">
                        <div className="notification-heading">
                          <strong>{activityTitle}</strong>
                        </div>
                        <p>
                          {item.actor?.name || 'Unknown user'}
                          {item.actor?.role ? ` · ${item.actor.role}` : ''}
                          {vendorName ? ` · ${vendorName}` : ''}
                        </p>
                        <p>
                          {item.entity_name || item.entity_type || 'Record'}
                          {item.order_number ? ` · Order ${item.order_number}` : ''}
                        </p>
                        {(oldValue || newValue) && (
                          <p>
                            {oldValue && `From ${oldValue}`}
                            {oldValue && newValue ? ' → ' : ''}
                            {newValue && `To ${newValue}`}
                          </p>
                        )}
                        <div className="notification-meta">
                          <span className="notification-date">
                            {formatDate(item.created_at)}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            {!activityLoading && filteredActivityItems.length > 0 && (
              <p className="notification-pagination-info">
                {activityFilter === 'all'
                  ? `Showing ${filteredActivityItems.length} of ${activityTotal} activity records`
                  : `Showing ${filteredActivityItems.length} matching records from the ${activityItems.length} loaded activity records`}
              </p>
            )}
          </div>
        </>
      )}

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