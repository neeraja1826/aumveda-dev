
import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  MessageSquare,
  Package,
  RefreshCw,
  Search,
  Star,
  Trash2,
  UserRound,
} from 'lucide-react';
import {
  deleteAdminReview,
  getResource,
} from '../services/adminService.js';
import { AyurvedicHeroBanner } from '../components/AyurvedicDoodles.jsx';
import Pagination, {
  ADMIN_LIST_PAGE_SIZE,
} from '../components/Pagination.jsx';
import AdminTableWrapper from '../components/AdminTableWrapper.jsx';

const formatDate = (value) => {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
};

const getCustomerName = (review) =>
  review.customer_name ||
  review.customer?.full_name ||
  review.full_name ||
  'Customer';

const getProductName = (review) =>
  review.product_name || review.product?.name || 'Product';

const getProductImage = (review) =>
  review.product_image_url ||
  review.product?.image_url ||
  review.product?.image ||
  '';

const getComment = (review) =>
  review.comment || review.content || review.review_text || review.description || 'No written feedback';

export default function Reviews() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [reload, setReload] = useState(0);
  const [selectedReview, setSelectedReview] = useState(null);

  useEffect(() => {
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active) return undefined;
        setLoading(true);
        setError('');
        return getResource('reviews', { limit: 100 });
      })
      .then(async (result) => {
        if (!active) return;

        const firstItems = Array.isArray(result)
          ? result
          : result?.items || [];
        const total = Array.isArray(result)
          ? firstItems.length
          : Number(result?.total) || firstItems.length;
        const offsets = [];

        for (let offset = 100; offset < total; offset += 100) {
          offsets.push(offset);
        }

        const remainingResults = await Promise.all(
          offsets.map((offset) =>
            getResource('reviews', { limit: 100, offset })
          )
        );
        const reviews = [
          ...firstItems,
          ...remainingResults.flatMap((page) =>
            Array.isArray(page) ? page : page?.items || []
          ),
        ];

        if (active) setItems(reviews);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || 'Unable to load reviews.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reload]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return items;

    return items.filter((item) =>
      [
        item.id,
        item.title,
        getCustomerName(item),
        getProductName(item),
        item.customer_id,
        item.product_id,
        getComment(item),
        item.rating,
      ]
        .filter((value) => value !== null && value !== undefined)
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [items, search]);

  const reviewPageCount = Math.max(
    1,
    Math.ceil(filteredItems.length / ADMIN_LIST_PAGE_SIZE)
  );
  const reviewPage = Math.min(currentPage, reviewPageCount - 1);
  const pageItems = filteredItems.slice(
    reviewPage * ADMIN_LIST_PAGE_SIZE,
    (reviewPage + 1) * ADMIN_LIST_PAGE_SIZE
  );

  function closeReviewDetails() {
    setSelectedReview(null);
  }

  async function handleDeleteReview(review) {
    if (deletingId !== null) return;

    const confirmed = window.confirm(
      `Delete this review for ${getProductName(review)}? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(review.id);
    setError('');

    try {
      await deleteAdminReview(review.id);
      setItems((current) =>
        current.filter((item) => item.id !== review.id)
      );
      setSelectedReview((current) =>
        current?.id === review.id ? null : current
      );
    } catch (requestError) {
      setError(requestError.message || 'Unable to delete review.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="module-page reviews-page">
      <style>{`
        .reviews-page {
          gap: 12px;
          margin-top: -14px;
          color: #26352D;
        }

        .reviews-page .aumveda-hero-banner {
          margin-bottom: 0 !important;
        }

        .reviews-page .review-summary {
          display: grid;
          grid-template-columns: minmax(180px, 202px);
          margin-bottom: 0;
        }

        .reviews-page .review-stat {
          display: flex;
          align-items: center;
          gap: 12px;
          min-height: 52px;
          padding: 10px 13px;
          border: 1px solid #f2e5b7;
          border-radius: 13px;
          background:
            radial-gradient(ellipse at 100% 100%, #fff0bd 0, transparent 52%),
            linear-gradient(110deg, #fffdf6, #fff8df);
          box-shadow: 0 3px 12px rgba(131, 98, 21, 0.06);
        }

        .reviews-page .review-stat-icon {
          display: grid;
          width: 40px;
          height: 40px;
          flex: 0 0 40px;
          place-items: center;
          border: 1px solid #f3dfa0;
          border-radius: 50%;
          background: #fffaf0;
          color: #e99a00;
        }

        .reviews-page .review-stat-label {
          margin-bottom: 2px;
          color: #5a5141;
          font-size: 11px;
          font-weight: 600;
        }

        .reviews-page .review-stat-value {
          color: #26352D;
          font-size: 22px;
          font-weight: 700;
          line-height: 1;
        }

        .reviews-page .review-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          padding: 8px 12px;
          border-bottom: 1px solid #edf0eb;
        }

        .reviews-page .review-count {
          color: #535f54;
          font-size: 11px;
          font-weight: 600;
        }

        .reviews-page .review-controls {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .reviews-page .review-search {
          display: flex;
          align-items: center;
          gap: 7px;
          width: 270px;
          min-height: 32px;
          box-sizing: border-box;
          padding: 0 9px;
          border: 1px solid #dfe5dc;
          border-radius: 9px;
          background: #fff;
          color: #66806b;
        }

        .reviews-page .review-search input {
          min-height: 36px;
          width: 100%;
          max-width: 100%;
          padding: 6px 0;
          border: 0;
          outline: 0;
          background: transparent;
          color: #344438;
          font: inherit;
          font-size: 11px;
        }

        .reviews-page .review-search:focus-within {
          border-color: #9ab79a;
          box-shadow: 0 0 0 2px rgba(84, 132, 82, 0.1);
        }

        .reviews-page .review-entity {
          display: flex;
          align-items: center;
          min-width: 0;
          gap: 8px;
        }

        .reviews-page .review-customer-avatar {
          display: grid;
          width: 25px;
          height: 25px;
          flex: 0 0 25px;
          place-items: center;
          border: 1px solid #d3e8c5;
          border-radius: 50%;
          background: #e4f2d8;
          color: #345b2d;
          font-size: 10px;
          font-weight: 700;
        }

        .reviews-page .review-entity-copy {
          min-width: 0;
        }

        .reviews-page .review-customer,
        .reviews-page .review-product {
          overflow: hidden;
          color: #26382c;
          font-size: 12px;
          font-weight: 650;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .reviews-page .review-id {
          max-width: 145px;
          margin-top: 2px;
          overflow: hidden;
          color: #869087;
          font-size: 9px;
          font-weight: 400;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .reviews-page .review-product-image,
        .reviews-page .review-product-image-fallback {
          display: grid;
          width: 32px;
          height: 32px;
          flex: 0 0 32px;
          place-items: center;
          overflow: hidden;
          border: 1px solid #e5e9dd;
          border-radius: 6px;
          background: #f7f8f2;
          color: #70816f;
          object-fit: cover;
        }

        .reviews-page .data-table {
          width: 100%;
          table-layout: fixed;
          border-collapse: separate;
          border-spacing: 0;
        }

        .reviews-page .data-table th,
        .reviews-page .data-table td {
          padding: 7px 10px;
          vertical-align: middle;
        }

        .reviews-page .data-table thead th {
          background: #edf6e8;
          color: #263b2b;
          font-size: 10px;
          font-weight: 750;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .reviews-page .review-column-label {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .reviews-page .data-table tbody td {
          border-bottom: 1px solid #edf0eb;
        }

        .reviews-page .data-table th:nth-child(1),
        .reviews-page .data-table td:nth-child(1) {
          width: 24%;
        }

        .reviews-page .data-table th:nth-child(2),
        .reviews-page .data-table td:nth-child(2) {
          width: 20%;
        }

        .reviews-page .data-table th:nth-child(3),
        .reviews-page .data-table td:nth-child(3) {
          width: 9%;
        }

        .reviews-page .data-table th:nth-child(4),
        .reviews-page .data-table td:nth-child(4) {
          width: 21%;
        }

        .reviews-page .data-table th:nth-child(5),
        .reviews-page .data-table td:nth-child(5) {
          width: 11%;
        }

        .reviews-page .data-table th:nth-child(6),
        .reviews-page .data-table td:nth-child(6) {
          width: 15%;
          padding-right: 6px;
          padding-left: 6px;
        }

        .reviews-page .review-rating {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 3px 7px;
          border: 1px solid #FDE68A;
          border-radius: 9999px;
          background: #FEF3C7;
          color: #B45309;
          font-weight: 600;
          font-size: 10px;
          white-space: nowrap;
        }

        .reviews-page .review-star {
          color: #D97706;
          font-size: 12px;
        }

        .reviews-page .review-comment {
          color: #28332d;
          font-size: 12px;
          line-height: 1.35;
          overflow-wrap: anywhere;
          white-space: normal;
        }

        .reviews-page .review-date {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          color: #566259;
          font-size: 11px;
          white-space: nowrap;
        }

        .reviews-page .review-empty {
          padding: 40px 18px;
          text-align: center;
        }

        .reviews-page .review-empty h3 {
          margin: 12px 0 6px;
          color: #344438;
          font-size: 16px;
        }

        .reviews-page .review-empty p {
          margin: 0;
          color: #7b847c;
          font-size: 13px;
        }

        .reviews-page .review-error {
          padding: 18px;
          color: #a13d3d;
          font-size: 13px;
        }

        .reviews-page .review-retry {
          margin-top: 10px;
          padding: 8px 12px;
          border: 1px solid #e5ceca;
          border-radius: 7px;
          background: #fff;
          color: #913f38;
          cursor: pointer;
        }

        .reviews-page .review-view-button {
          white-space: nowrap;
          min-height: 25px;
          padding: 4px 8px;
          border: 1px solid #d5e5ce;
          border-radius: 999px;
          background: #fbfef9;
          color: #234a30;
          font-size: 10px;
          font-weight: 650;
        }

        .reviews-page .review-row-actions {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 5px;
          white-space: nowrap;
        }

        .reviews-page .review-delete-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 25px;
          height: 25px;
          border: 1px solid #F3CCCC;
          border-radius: 7px;
          background: #FFF8F8;
          color: #A3332A;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .reviews-page .review-delete-button:hover:not(:disabled) {
          border-color: #D98983;
          background: #FDF1F0;
          color: #7F1D1D;
        }

        .reviews-page .review-delete-button:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .review-detail-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(14, 40, 28, 0.48);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
        }

        .review-detail-modal {
          width: min(620px, 100%);
          max-height: 90vh;
          overflow: auto;
          padding: 28px;
          border: 1px solid #E7EAE2;
          border-radius: 20px;
          background: #FFFFFF;
          box-shadow: 0 24px 70px rgba(18, 61, 43, 0.22);
        }

        .review-detail-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          padding-bottom: 18px;
          border-bottom: 1px solid #EDF3EC;
        }

        .review-detail-eyebrow {
          display: block;
          margin-bottom: 5px;
          color: #2E6950;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: .08em;
          text-transform: uppercase;
        }

        .review-detail-header h3 {
          margin: 0;
          color: var(--brand-primary);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 20px;
          font-weight: 600;
        }

        .review-detail-close {
          width: 36px;
          height: 36px;
          border: 1px solid #E5EBE4;
          border-radius: 10px;
          background: var(--page-background);
          color: var(--brand-primary);
          font-size: 22px;
          display: grid;
          place-items: center;
          cursor: pointer;
          transition: all 0.18s ease;
        }

        .review-detail-close:hover {
          background: #E8F0E7;
          border-color: #2E6950;
        }

        .review-detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin-top: 20px;
        }

        .review-detail-grid > div,
        .review-detail-comment {
          padding: 14px 16px;
          border: 1px solid #E7EAE2;
          border-radius: 12px;
          background: var(--page-background);
        }

        .review-detail-grid span,
        .review-detail-comment > span {
          display: block;
          margin-bottom: 5px;
          color: #5F6E64;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .review-detail-grid strong {
          display: block;
          color: var(--brand-primary);
          font-size: 13.5px;
          overflow-wrap: anywhere;
        }

        .review-detail-comment {
          margin-top: 16px;
        }

        .review-detail-comment p {
          margin: 0;
          color: #5F6E64;
          font-size: 13.5px;
          line-height: 1.7;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        @media (max-width: 700px) {
          .review-detail-grid {
            grid-template-columns: 1fr;
          }

          .reviews-page .review-summary {
            gap: 8px;
          }

          .reviews-page .review-stat {
            padding: 9px 11px;
          }

          .reviews-page .review-stat-label {
            font-size: 10px;
          }

          .reviews-page .review-stat-value {
            font-size: 20px;
          }

          .reviews-page .review-toolbar {
            align-items: stretch;
            padding: 13px;
          }

          .reviews-page .review-controls {
            width: 100%;
          }

          .reviews-page .review-search {
            flex: 1;
            width: 100%;
            min-width: 0;
          }

          .reviews-page .data-table th,
          .reviews-page .data-table td {
            padding: 7px 8px;
          }

          .reviews-page .review-id {
            max-width: 105px;
          }

          .reviews-page .review-product-image,
          .reviews-page .review-product-image-fallback {
            width: 27px;
            height: 27px;
            flex-basis: 27px;
          }

          .reviews-page .review-row-actions {
            gap: 3px;
          }

          .reviews-page .review-view-button {
            padding: 4px 6px;
          }
        }

        @media (max-width: 380px) {
          .reviews-page .review-summary {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <AyurvedicHeroBanner
        eyebrow="AUMVEDA CUSTOMER TESTIMONIALS"
        title="Reviews, Ratings & Herbal Feedback"
        description="Track customer reviews, ratings and product feedback in one place."
        badgeText={`${items.length} Reviews`}
        doodle="flower"
      >
        <button
          type="button"
          className="primary-button"
          onClick={() => setReload((current) => current + 1)}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </AyurvedicHeroBanner>

      <div className="review-summary">
        <div className="review-stat">
          <div className="review-stat-icon" aria-hidden="true">
            <Star size={23} />
          </div>
          <div>
            <div className="review-stat-label">Customer Reviews</div>
            <div className="review-stat-value">{items.length}</div>
          </div>
        </div>
      </div>

      <div className="module-card">
        <div className="review-toolbar">
          <span className="review-count">
            Showing {loading ? '…' : filteredItems.length} of {items.length} reviews
          </span>

          <div className="review-controls">
            <label className="review-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(0);
                }}
                placeholder="Search reviews, product or customer…"
                aria-label="Search reviews, product or customer"
              />
            </label>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">Loading reviews…</div>
        ) : error && items.length === 0 ? (
          <div className="review-error" role="alert">
            <div>{error}</div>
            <button
              type="button"
              className="review-retry"
              onClick={() => setReload((current) => current + 1)}
            >
              Try again
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="review-empty">
            <div className="aumveda-empty-icon-wrap">
              <MessageSquare size={32} strokeWidth={1.7} color="#2e6d4b" aria-hidden="true" />
            </div>

            <h3>
              {items.length === 0
                ? 'No reviews yet'
                : 'No matching reviews'}
            </h3>

            <p>
              {items.length === 0
                ? 'Customer feedback will appear here when reviews are submitted.'
                : 'Try another search term.'}
            </p>
          </div>
        ) : (
          <AdminTableWrapper className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>
                    <span className="review-column-label">
                      <UserRound size={12} /> Customer
                    </span>
                  </th>
                  <th>
                    <span className="review-column-label">
                      <Package size={12} /> Product
                    </span>
                  </th>
                  <th>
                    <span className="review-column-label">
                      <Star size={12} /> Rating
                    </span>
                  </th>
                  <th>
                    <span className="review-column-label">
                      <MessageSquare size={12} /> Feedback
                    </span>
                  </th>
                  <th>
                    <span className="review-column-label">
                      <CalendarDays size={12} /> Date
                    </span>
                  </th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {pageItems.map((item) => (
                  <tr key={item.id}>
                    <td className="admin-name-cell">
                      <div className="review-entity">
                        <div className="review-customer-avatar" aria-hidden="true">
                          {getCustomerName(item).charAt(0).toUpperCase()}
                        </div>
                        <div className="review-entity-copy">
                          <div className="review-customer" title={getCustomerName(item)}>
                            {getCustomerName(item)}
                          </div>
                          <div className="review-id" title={item.customer_id || ''}>
                            {item.customer_id || 'Customer'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="admin-name-cell">
                      <div className="review-entity">
                        {getProductImage(item) ? (
                          <img
                            className="review-product-image"
                            src={getProductImage(item)}
                            alt=""
                            loading="lazy"
                          />
                        ) : (
                          <div className="review-product-image-fallback" aria-hidden="true">
                            <Package size={15} />
                          </div>
                        )}
                        <div className="review-entity-copy">
                          <div className="review-product" title={getProductName(item)}>
                            {getProductName(item)}
                          </div>
                          <div className="review-id" title={item.product_id || ''}>
                            {item.product_id || 'Product'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="admin-number-cell">
                      <span className="review-rating">
                        <span className="review-star">★</span>
                        {item.rating ?? '—'}
                      </span>
                    </td>

                    <td>
                      <div className="review-comment">
                        {getComment(item)}
                      </div>
                    </td>

                    <td>
                      <div className="review-date">
                        <CalendarDays size={12} aria-hidden="true" />
                        {formatDate(item.created_at || item.updated_at)}
                      </div>
                    </td>

                    <td className="admin-actions-cell">
                      <div className="review-row-actions">
                        <button
                          type="button"
                          className="secondary-button review-view-button"
                          onClick={() => setSelectedReview(item)}
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          className="review-delete-button"
                          onClick={() => handleDeleteReview(item)}
                          disabled={deletingId !== null}
                          title="Delete review"
                          aria-label={`Delete review for ${getProductName(item)}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableWrapper>
        )}

        {error && items.length > 0 && (
          <div className="review-error" role="alert">
            {error}
          </div>
        )}
        {!loading && (
          <Pagination
            totalItems={filteredItems.length}
            currentPage={reviewPage}
            pageSize={ADMIN_LIST_PAGE_SIZE}
            onPageChange={setCurrentPage}
            itemLabel="reviews"
          />
        )}
      </div>
      {selectedReview && (
        <div
          className="review-detail-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeReviewDetails();
          }}
        >
          <div className="review-detail-modal" role="dialog" aria-modal="true" aria-labelledby="review-detail-title">
            <div className="review-detail-header">
              <div>
                <span className="review-detail-eyebrow">Review Details</span>
                <h3 id="review-detail-title">{getProductName(selectedReview)}</h3>
              </div>
              <button type="button" className="review-detail-close" onClick={closeReviewDetails} aria-label="Close review details">×</button>
            </div>

            <div className="review-detail-grid">
              <div><span>Review ID</span><strong>{selectedReview.id ?? '—'}</strong></div>
              <div><span>Customer</span><strong>{getCustomerName(selectedReview)}</strong></div>
              <div><span>Rating</span><strong>{selectedReview.rating != null ? `${selectedReview.rating} / 5` : '—'}</strong></div>
              <div><span>Date</span><strong>{formatDate(selectedReview.created_at || selectedReview.updated_at)}</strong></div>
            </div>

            <div className="review-detail-comment">
              <span>Customer Feedback</span>
              <p>{getComment(selectedReview)}</p>
            </div>
          </div>
        </div>
      )}

    </section>
  );
}
