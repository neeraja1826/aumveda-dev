import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Package, XCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getAdminNotification,
  markAdminNotificationRead,
  reviewProductDeletionRequest,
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
  if (Array.isArray(value)) {
    return value.map(displayRevisionValue).join(', ');
  }
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(
        ([key, item]) =>
          `${formatRevisionLabel(key)}: ${displayRevisionValue(item)}`
      )
      .join(' · ');
  }
  return String(value);
}

function formatRevisionLabel(value) {
  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function valuesDiffer(before, after) {
  if (
    before === null ||
    before === undefined ||
    before === ''
  ) {
    return after !== null && after !== undefined && after !== '';
  }

  if (
    after === null ||
    after === undefined ||
    after === ''
  ) {
    return true;
  }

  if (before === after) return false;
  if (
    typeof before !== 'object' ||
    typeof after !== 'object' ||
    Array.isArray(before) !== Array.isArray(after)
  ) {
    return true;
  }

  const beforeKeys = Object.keys(before);
  const afterKeys = Object.keys(after);

  return (
    beforeKeys.length !== afterKeys.length ||
    beforeKeys.some(
      (key) =>
        !Object.hasOwn(after, key) ||
        valuesDiffer(before[key], after[key])
    )
  );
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
      revisionVariantFields.forEach(([key, label]) => {
        if (variant[key] === null || variant[key] === undefined || variant[key] === '') {
          return;
        }

        changes.push({
          section: 'Variants',
          label: `Added: ${name} — ${label}`,
          fieldKey: key,
          before: null,
          after: variant[key],
        });
      });
      return;
    }

    revisionVariantFields.forEach(([key, label]) => {
      if (valuesDiffer(currentVariant[key], variant[key])) {
        changes.push({
          section: 'Variants',
          label: `${name} — ${label}`,
          fieldKey: key,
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
        fieldKey: 'image_url',
        imageAlt: label,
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
          fieldKey: key,
          imageAlt: label,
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
        fieldKey: 'image_url',
        imageAlt: image.alt_text || `Image ${index + 1}`,
        before: image.image_url,
        after: 'Removed',
      });
    }
  });

  return changes;
}

function RevisionValue({ value, fieldKey, version, imageAlt, categoryNames }) {
  if (fieldKey === 'category_id' && value) {
    return categoryNames?.[String(value)] || displayRevisionValue(value);
  }

  if (
    fieldKey === 'image_url' &&
    typeof value === 'string' &&
    /^https?:\/\//i.test(value)
  ) {
    return (
      <figure className="product-revision-image">
        <img src={value} alt={imageAlt || 'Product image'} />
        <figcaption>{version} image</figcaption>
      </figure>
    );
  }

  if (
    fieldKey === 'attributes' &&
    value &&
    typeof value === 'object' &&
    !Array.isArray(value)
  ) {
    return (
      <dl className="product-revision-attributes">
        {Object.entries(value).map(([key, item]) => (
          <div key={key}>
            <dt>{formatRevisionLabel(key)}</dt>
            <dd>{displayRevisionValue(item)}</dd>
          </div>
        ))}
      </dl>
    );
  }

  return displayRevisionValue(value);
}

function ProductRevisionChanges({ currentProduct, revision, categoryNames }) {
  const changes = getRevisionChanges(currentProduct, revision);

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
                  <td>
                    <RevisionValue
                      value={change.before}
                      fieldKey={change.fieldKey}
                      version="Current"
                      imageAlt={change.imageAlt}
                      categoryNames={categoryNames}
                    />
                  </td>
                  <td>
                    <RevisionValue
                      value={change.after}
                      fieldKey={change.fieldKey}
                      version="Submitted"
                      imageAlt={change.imageAlt}
                      categoryNames={categoryNames}
                    />
                  </td>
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

  async function reviewDeletionRequest(approvalStatus) {
    const deletionRequest = notification?.deletion_request;
    if (
      !notification?.product_id ||
      !deletionRequest?.id ||
      reviewing
    ) {
      return;
    }

    setReviewing(true);
    setReviewError('');
    setReviewMessage('');

    try {
      const result = await reviewProductDeletionRequest(
        notification.product_id,
        deletionRequest.id,
        approvalStatus
      );
      const reviewedRequest = result?.request || result;

      setNotification((current) =>
        current
          ? {
              ...current,
              deletion_request: {
                ...current.deletion_request,
                ...reviewedRequest,
                status: reviewedRequest?.status || approvalStatus,
              },
            }
          : current
      );
      setReviewMessage(
        approvalStatus === 'approved'
          ? 'Deletion request approved. The product has been removed.'
          : 'Deletion request rejected. The product remains available.'
      );
    } catch (requestError) {
      setReviewError(
        requestError.message || 'Unable to review this deletion request.'
      );
    } finally {
      setReviewing(false);
    }
  }

  const referenceType = notification?.reference_type;
  const notificationType = String(
    notification?.notification_type || ''
  ).toLowerCase();
  const productNotificationText = [
    notificationType,
    notification?.title,
    notification?.message,
    referenceType,
  ].filter(Boolean).join(' ').toLowerCase();
  const isProductDeletionNotification =
    Boolean(notification?.deletion_request) ||
    (productNotificationText.includes('product') &&
      (productNotificationText.includes('deletion') ||
        productNotificationText.includes('delete')));
  const isPendingProductDeletionRequest =
    isProductDeletionNotification &&
    String(notification?.deletion_request?.status || '').toLowerCase() ===
      'pending';
  const isProductNotification =
    referenceType === 'product' ||
    referenceType === 'products' ||
    referenceType === 'vendor_product' ||
    referenceType === 'vendor_products' ||
    referenceType === 'vendor_product_updated' ||
    isProductDeletionNotification ||
    Boolean(notification?.product_id);
  const isProductUpdateNotification =
    isProductNotification &&
    !isProductDeletionNotification &&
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
        aria-label="Back to notifications"
      >
        <ArrowLeft size={16} />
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
              {isProductDeletionNotification
                ? notification.title || 'Product deletion request'
                : isProductUpdateNotification
                ? notification.title || 'Vendor product updated'
                : isProductNotification
                  ? 'New product uploaded for approval'
                : notification.title || 'Notification'}
            </h1>

            {isProductNotification ? (
              <>
                <p className="notification-detail-message">
                  {isProductDeletionNotification
                    ? notification.message ||
                      `${notification.product_name || 'This product'} was submitted by ${notification.vendor_name || 'the vendor'} for deletion approval.`
                    : isProductUpdateNotification
                    ? notification.message ||
                      (notification.product_name
                        ? `${notification.product_name} was updated by ${notification.vendor_name || 'the vendor'}.`
                        : 'Product update details are unavailable.')
                    : notification.product_name
                      ? `${notification.product_name} was submitted by ${notification.vendor_name || 'a vendor'} for approval.`
                      : `A new product was submitted by ${notification.vendor_name || 'a vendor'} for approval.`}
                </p>
                {isProductUpdateNotification &&
                  (notification.revision ? (
                    <ProductRevisionChanges
                      currentProduct={notification.current_product}
                      revision={notification.revision}
                      categoryNames={notification.category_names}
                    />
                  ) : (
                    <p className="product-revision-status" role="status">
                      Revision details are unavailable for this notification.
                    </p>
                  ))}
                {isProductDeletionNotification &&
                  notification.deletion_request && (
                    <section className="product-deletion-request">
                      <h2>Deletion request</h2>
                      <span>Vendor’s reason</span>
                      <p>
                        {notification.deletion_request.reason ||
                          notification.deletion_request.deletion_reason ||
                          'No reason was provided.'}
                      </p>
                    </section>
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
                {isPendingProductDeletionRequest && (
                  <div className="product-revision-actions">
                    <button
                      type="button"
                      className="product-review-reject-button"
                      onClick={() => reviewDeletionRequest('rejected')}
                      disabled={reviewing}
                    >
                      <XCircle size={15} />
                      {reviewing ? 'Updating...' : 'Reject deletion'}
                    </button>
                    <button
                      type="button"
                      className="product-review-approve-button"
                      onClick={() => reviewDeletionRequest('approved')}
                      disabled={reviewing}
                    >
                      <CheckCircle2 size={15} />
                      {reviewing ? 'Updating...' : 'Approve deletion'}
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

        .notification-detail-page > .secondary-button {
          width: fit-content;
          min-width: 0;
          justify-self: start;
        }

        .notification-detail-card {
          width: 100%;
          max-width: 960px;
          box-sizing: border-box;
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

        .product-deletion-request {
          margin: 24px 0;
          padding: 16px;
          border: 1px solid #dce8e2;
          border-radius: 12px;
          background: #f7faf7;
        }

        .product-deletion-request h2 {
          margin: 0 0 12px;
          color: #203b37;
          font-size: 16px;
        }

        .product-deletion-request span {
          color: #718582;
          font-size: 12px;
          font-weight: 600;
        }

        .product-deletion-request p {
          margin: 6px 0 0;
          color: #405450;
          line-height: 1.6;
          white-space: pre-wrap;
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

        .product-revision-image {
          display: grid;
          justify-items: start;
          gap: 4px;
          margin: 0;
        }

        .product-revision-image img {
          width: 68px;
          height: 68px;
          border: 1px solid #dce8e2;
          border-radius: 8px;
          object-fit: cover;
        }

        .product-revision-image figcaption {
          color: #718582;
          font-size: 11px;
          white-space: nowrap;
        }

        .product-revision-attributes {
          display: grid;
          gap: 4px;
          margin: 0;
        }

        .product-revision-attributes > div {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
        }

        .product-revision-attributes dt {
          color: #526461;
          font-weight: 600;
        }

        .product-revision-attributes dt::after {
          content: ':';
        }

        .product-revision-attributes dd {
          margin: 0;
        }

        .product-revision-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 24px;
          padding-top: 18px;
          border-top: 1px solid #e8efeb;
        }

        .product-revision-actions .product-review-approve-button,
        .product-revision-actions .product-review-reject-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 44px;
          padding: 0 18px;
          border: 1px solid transparent;
          border-radius: 11px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition:
            transform 160ms ease,
            box-shadow 160ms ease,
            background-color 160ms ease,
            border-color 160ms ease;
        }

        .product-revision-actions .product-review-approve-button {
          border-color: #1d5e43;
          background: linear-gradient(135deg, #287653, #174b37);
          color: #fff;
          box-shadow: 0 4px 11px rgba(29, 94, 67, 0.2);
        }

        .product-revision-actions .product-review-approve-button:hover:not(:disabled) {
          background: linear-gradient(135deg, #328660, #1d5e43);
          box-shadow: 0 7px 16px rgba(29, 94, 67, 0.26);
          transform: translateY(-1px);
        }

        .product-revision-actions .product-review-reject-button {
          border-color: #efcfcb;
          background: #fff;
          color: #a3332a;
        }

        .product-revision-actions .product-review-reject-button:hover:not(:disabled) {
          border-color: #dfaaa5;
          background: #fff5f4;
          box-shadow: 0 4px 11px rgba(163, 51, 42, 0.1);
          transform: translateY(-1px);
        }

        .product-revision-actions button:active:not(:disabled) {
          transform: translateY(0);
        }

        .product-revision-actions button:focus-visible {
          outline: 3px solid rgba(46, 105, 80, 0.24);
          outline-offset: 2px;
        }

        .product-revision-actions button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          box-shadow: none;
        }

        @media (max-width: 560px) {
          .product-revision-actions {
            flex-direction: column-reverse;
            align-items: stretch;
          }

          .product-revision-actions button {
            width: 100%;
          }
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
