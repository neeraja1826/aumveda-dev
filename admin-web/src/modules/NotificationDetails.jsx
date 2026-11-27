import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Package, XCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getAdminNotification,
  markAdminNotificationRead,
  reviewProductRevision,
} from '../services/adminService.js';
import OrderNotificationDetails from '../components/OrderNotificationDetails.jsx';
import NotificationReferenceDetails from '../components/NotificationReferenceDetails.jsx';

const revisionProductFields = [
  ['category_id', 'Category'],
  ['name', 'Product name'],
  ['short_description', 'Short description'],
  ['description', 'Description'],
  ['ingredients', 'Ingredients'],
  ['benefits', 'Benefits'],
  ['directions', 'Directions'],
  ['warnings', 'Warnings'],
];

const revisionVariantFields = [
  ['name', 'Name'],
  ['sku', 'SKU'],
  ['price', 'Price'],
  ['compare_at_price', 'Compare-at price'],
  ['cost_price', 'Cost price'],
  ['is_active', 'Active'],
  ['attributes', 'Attributes'],
];

const revisionImageFields = [
  ['image_url', 'Image URL'],
  ['alt_text', 'Alt text'],
  ['sort_order', 'Display order'],
  ['is_primary', 'Primary image'],
];

function displayRevisionValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function valuesDiffer(before, after) {
  return JSON.stringify(before ?? null) !== JSON.stringify(after ?? null);
}

function getRevisionChanges(currentProduct, revision) {
  const changes = [];
  const proposedProduct = revision?.product_data || {};

  revisionProductFields.forEach(([key, label]) => {
    if (valuesDiffer(currentProduct?.[key], proposedProduct[key])) {
      changes.push({
        section: 'Product details',
        label,
        before: currentProduct?.[key],
        after: proposedProduct[key],
      });
    }
  });

  const currentVariants = currentProduct?.product_variants || [];
  const proposedVariants = revision?.variants_data || [];
  const currentVariantsById = new Map(
    currentVariants.map((variant) => [String(variant.id), variant])
  );
  const proposedVariantIds = new Set(
    proposedVariants
      .filter((variant) => variant.id)
      .map((variant) => String(variant.id))
  );

  proposedVariants.forEach((variant, index) => {
    const currentVariant = variant.id
      ? currentVariantsById.get(String(variant.id))
      : null;
    const name = variant.name || variant.sku || `Variant ${index + 1}`;

    if (!currentVariant) {
      changes.push({
        section: 'Variants',
        label: `Added: ${name}`,
        before: null,
        after: revisionVariantFields
          .map(([key, label]) => `${label}: ${displayRevisionValue(variant[key])}`)
          .join(' · '),
      });
      return;
    }

    revisionVariantFields.forEach(([key, label]) => {
      if (valuesDiffer(currentVariant[key], variant[key])) {
        changes.push({
          section: 'Variants',
          label: `${name} — ${label}`,
          before: currentVariant[key],
          after: variant[key],
        });
      }
    });
  });

  currentVariants.forEach((variant, index) => {
    if (!proposedVariantIds.has(String(variant.id))) {
      changes.push({
        section: 'Variants',
        label: `Removed: ${variant.name || variant.sku || `Variant ${index + 1}`}`,
        before: 'Present',
        after: 'Removed',
      });
    }
  });

  const currentImages = currentProduct?.product_images || [];
  const proposedImages = revision?.images_data || [];
  const currentImagesById = new Map(
    currentImages.map((image) => [String(image.id), image])
  );
  const proposedImageIds = new Set(
    proposedImages
      .filter((image) => image.id)
      .map((image) => String(image.id))
  );

  proposedImages.forEach((image, index) => {
    const currentImage = image.id
      ? currentImagesById.get(String(image.id))
      : null;
    const label = image.alt_text || `Image ${index + 1}`;

    if (!currentImage) {
      changes.push({
        section: 'Images',
        label: `Added: ${label}`,
        before: null,
        after: image.image_url,
      });
      return;
    }

    revisionImageFields.forEach(([key, fieldLabel]) => {
      if (valuesDiffer(currentImage[key], image[key])) {
        changes.push({
          section: 'Images',
          label: `${label} — ${fieldLabel}`,
          before: currentImage[key],
          after: image[key],
        });
      }
    });
  });

  currentImages.forEach((image, index) => {
    if (!proposedImageIds.has(String(image.id))) {
      changes.push({
        section: 'Images',
        label: `Removed: ${image.alt_text || `Image ${index + 1}`}`,
        before: image.image_url,
        after: 'Removed',
      });
    }
  });

  return changes;
}

function ProductRevisionChanges({ currentProduct, revision, categoryNames }) {
  const changes = getRevisionChanges(currentProduct, revision);
  const displayFieldValue = (value, label) =>
    label === 'Category' && value
      ? categoryNames?.[String(value)] || displayRevisionValue(value)
      : displayRevisionValue(value);

  return (
    <section className="product-revision-changes">
      <h2>Changes requested</h2>
      {changes.length ? (
        <div className="product-revision-table-wrap">
          <table className="product-revision-table">
            <thead>
              <tr>
                <th>Section</th>
                <th>Field</th>
                <th>Current</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((change, index) => (
                <tr key={`${change.section}-${change.label}-${index}`}>
                  <td>{change.section}</td>
                  <td>{change.label}</td>
                  <td>{displayFieldValue(change.before, change.label)}</td>
                  <td>{displayFieldValue(change.after, change.label)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No differences were found between the current product and this revision.</p>
      )}
    </section>
  );
}

export default function NotificationDetails() {
  const { notificationId } = useParams();
  const navigate = useNavigate();
  const [notification, setNotification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [readError, setReadError] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadNotification() {
      setLoading(true);
      setError('');
      setReadError('');

      try {
        const result = await getAdminNotification(notificationId);
        const item = result?.notification ?? result;

        if (!active) return;
        setNotification(item);

        if (item?.id && !item.is_read) {
          try {
            await markAdminNotificationRead(item.id);
            if (active) {
              setNotification((current) =>
                current ? { ...current, is_read: true } : current
              );
            }
          } catch (requestError) {
            if (active) {
              setReadError(
                requestError.message || 'Unable to mark this notification as read.'
              );
            }
          }
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.message || 'Unable to load this notification.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadNotification();
    return () => {
      active = false;
    };
  }, [notificationId]);

  function viewProduct() {
    if (!notification?.vendor_id || !notification?.product_id) return;

    const approvalStatus =
      String(notification.approval_status || '').toLowerCase() === 'pending'
        ? 'pending'
        : 'all';
    const query = new URLSearchParams({
      productId: String(notification.product_id),
      approvalStatus,
    });

    navigate(
      `/admin/vendors/${encodeURIComponent(notification.vendor_id)}?${query.toString()}`
    );
  }

  async function reviewRevision(approvalStatus) {
    const revision = notification?.revision;
    if (!notification?.product_id || !revision?.id || reviewing) return;

    setReviewing(true);
    setReviewError('');
    setReviewMessage('');

    try {
      const result = await reviewProductRevision(
        notification.product_id,
        revision.id,
        approvalStatus
      );
      const reviewedRevision = result?.revision || result;
      const finalStatus = reviewedRevision?.status || approvalStatus;

      setNotification((current) =>
        current
          ? {
              ...current,
              revision: {
                ...current.revision,
                ...reviewedRevision,
                status: finalStatus,
              },
            }
          : current
      );
      setReviewMessage(
        approvalStatus === 'approved'
          ? 'Revision approved. The submitted changes are now live.'
          : 'Revision rejected. The current product remains unchanged.'
      );
    } catch (requestError) {
      setReviewError(
        requestError.message || 'Unable to review this product revision.'
      );
    } finally {
      setReviewing(false);
    }
  }

  const referenceType = notification?.reference_type;
  const notificationType = String(
    notification?.notification_type || ''
  ).toLowerCase();
  const isProductNotification =
    referenceType === 'product' ||
    referenceType === 'products' ||
    referenceType === 'vendor_product' ||
    referenceType === 'vendor_products' ||
    referenceType === 'vendor_product_updated' ||
    Boolean(notification?.product_id);
  const isProductUpdateNotification =
    isProductNotification &&
    (Boolean(notification?.revision) ||
      referenceType === 'vendor_product_updated' ||
      (notificationType.includes('product') &&
        (notificationType.includes('update') ||
          notificationType.includes('revision'))));
  const isPendingProductRevision =
    isProductUpdateNotification &&
    notification?.revision?.status === 'pending';
  const isOrderNotification =
    referenceType === 'order' || referenceType === 'orders';

  return (
    <section className="module-page notification-detail-page">
      <button
        type="button"
        className="secondary-button"
        onClick={() => navigate('/admin/notifications')}
      >
        <ArrowLeft size={16} />
        Back to notifications
      </button>

      <div className="module-card notification-detail-card">
        {loading ? (
          <div className="loading-state">Loading notification...</div>
        ) : error ? (
          <div className="error-state" role="alert">{error}</div>
        ) : notification ? (
          <>
            <div className="notification-detail-icon" aria-hidden="true">
              <Package size={23} />
            </div>
            <span className="notification-detail-eyebrow">
              {isProductUpdateNotification
                ? 'PRODUCT UPDATE'
                : isProductNotification
                  ? 'PRODUCT APPROVAL'
                  : 'ADMIN NOTIFICATION'}
            </span>
            <h1>
              {isProductUpdateNotification
                ? notification.title || 'Vendor product updated'
                : isProductNotification
                  ? 'New product uploaded for approval'
                : notification.title || 'Notification'}
            </h1>

            {isProductNotification ? (
              <>
                <p className="notification-detail-message">
                  {isProductUpdateNotification
                    ? notification.message ||
                      (notification.product_name
                        ? `${notification.product_name} was updated by ${notification.vendor_name || 'the vendor'}.`
                        : 'Product update details are unavailable.')
                    : notification.product_name
                      ? `${notification.product_name} was submitted by ${notification.vendor_name || 'a vendor'} for approval.`
                      : `A new product was submitted by ${notification.vendor_name || 'a vendor'} for approval.`}
                </p>
                {isProductUpdateNotification && notification.revision && (
                  <ProductRevisionChanges
                    currentProduct={notification.current_product}
                    revision={notification.revision}
                    categoryNames={notification.category_names}
                  />
                )}
                <div className="notification-detail-vendor">
                  <span>Vendor</span>
                  <strong>{notification.vendor_name || 'Vendor details unavailable'}</strong>
                </div>
                {notification.vendor_id && notification.product_id && (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={viewProduct}
                  >
                    View product
                  </button>
                )}
                {reviewMessage && (
                  <div className="notification-success" role="status">
                    {reviewMessage}
                  </div>
                )}
                {reviewError && (
                  <div className="error-state" role="alert">
                    {reviewError}
                  </div>
                )}
                {isPendingProductRevision && (
                  <div className="product-revision-actions">
                    <button
                      type="button"
                      className="product-review-reject-button"
                      onClick={() => reviewRevision('rejected')}
                      disabled={reviewing}
                    >
                      <XCircle size={15} />
                      {reviewing ? 'Updating...' : 'Reject changes'}
                    </button>
                    <button
                      type="button"
                      className="product-review-approve-button"
                      onClick={() => reviewRevision('approved')}
                      disabled={reviewing}
                    >
                      <CheckCircle2 size={15} />
                      {reviewing ? 'Updating...' : 'Approve changes'}
                    </button>
                  </div>
                )}
                {isProductUpdateNotification &&
                  notification.revision &&
                  !isPendingProductRevision &&
                  !reviewMessage && (
                    <p className="product-revision-status">
                      Revision status: {notification.revision.status}
                    </p>
                  )}
              </>
            ) : isOrderNotification ? (
              <>
                <p className="notification-detail-message">
                  {notification.message || 'Order notification'}
                </p>
                {notification.order ? (
                  <OrderNotificationDetails order={notification.order} />
                ) : (
                  <div className="error-state" role="status">
                    Order details are unavailable.
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="notification-detail-message">
                  {notification.message || 'No message available.'}
                </p>
                {notification.reference_record ? (
                  <NotificationReferenceDetails
                    record={notification.reference_record}
                    referenceType={referenceType}
                  />
                ) : notification.reference_id ? (
                  <div className="error-state" role="status">
                    Referenced record details are unavailable.
                  </div>
                ) : null}
              </>
            )}

            {readError && (
              <div className="error-state" role="alert">{readError}</div>
            )}
          </>
        ) : (
          <div className="error-state" role="alert">
            Notification not found.
          </div>
        )}
      </div>

      <style>{`
        .notification-detail-page {
          display: grid;
          gap: 18px;
        }

        .notification-detail-card {
          max-width: 760px;
          padding: 32px;
        }

        .notification-detail-icon {
          display: grid;
          width: 48px;
          height: 48px;
          place-items: center;
          border-radius: 14px;
          background: #e8f3ef;
          color: #286b65;
          margin-bottom: 18px;
        }

        .notification-detail-eyebrow {
          color: #718582;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: .08em;
        }

        .notification-detail-card h1 {
          margin: 8px 0;
          color: #203b37;
          font-size: 24px;
        }

        .notification-detail-message {
          color: #526461;
          line-height: 1.6;
        }

        .notification-detail-vendor {
          display: grid;
          gap: 4px;
          margin: 22px 0;
        }

        .notification-detail-vendor span {
          color: #718582;
          font-size: 12px;
        }

        .product-revision-changes {
          margin: 24px 0;
        }

        .product-revision-changes h2 {
          color: #203b37;
          font-size: 17px;
          margin: 0 0 12px;
        }

        .product-revision-table-wrap {
          overflow-x: auto;
          border: 1px solid #dce8e2;
          border-radius: 10px;
        }

        .product-revision-table {
          width: 100%;
          border-collapse: collapse;
          color: #405450;
          font-size: 13px;
          text-align: left;
        }

        .product-revision-table th,
        .product-revision-table td {
          padding: 10px 12px;
          border-bottom: 1px solid #e8efeb;
          vertical-align: top;
          overflow-wrap: anywhere;
          min-width: 100px;
        }

        .product-revision-table th {
          background: #f5f9f6;
          color: #526461;
          font-weight: 700;
        }

        .product-revision-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 20px;
        }

        .product-revision-actions button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
        }

        .product-revision-status {
          color: #526461;
          font-weight: 600;
          text-transform: capitalize;
        }
      `}</style>
    </section>
  );
}
