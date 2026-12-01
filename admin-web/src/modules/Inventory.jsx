
import { useEffect, useMemo, useState } from 'react';
import {
  getResource,
  getInventoryStock,
  adjustInventoryStock,
} from '../services/adminService.js';
import { AyurvedicHeroBanner } from '../components/AyurvedicDoodles.jsx';
import AdminTableWrapper from '../components/AdminTableWrapper.jsx';

const formatDate = (value) => {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};

const getTransactionType = (item) =>
  String(
    item.transaction_type ||
      item.type ||
      item.transaction_type_name ||
      'Unknown'
  ).toLowerCase();

const getQuantity = (item) =>
  item.quantity_change ?? item.quantity_delta ?? item.quantity ?? null;

const getProductName = (item) =>
  item.product_name || item.product?.name || item.product_id || '—';

const getLowStockThreshold = (item, defaultThreshold) => {
  const threshold = Number(
    item.attributes?.low_stock_threshold ??
      defaultThreshold ??
      10
  );
  return Number.isFinite(threshold) && threshold >= 0
    ? threshold
    : 10;
};

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [reload, setReload] = useState(0);
const [stockFilter, setStockFilter] = useState('all');

  const [stockItems, setStockItems] = useState([]);
  const [defaultLowStockThreshold, setDefaultLowStockThreshold] =
    useState(null);
  const [stockLoading, setStockLoading] = useState(true);
  const [stockError, setStockError] = useState('');
  const [stockSearch, setStockSearch] = useState('');
  const [stockReload, setStockReload] = useState(0);
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  const [selectedVariant, setSelectedVariant] = useState(null);
  const [adjustmentAction, setAdjustmentAction] = useState('add');
  const [adjustmentQuantity, setAdjustmentQuantity] = useState('1');
  const [adjustmentNotes, setAdjustmentNotes] = useState('');
  const [adjustmentLoading, setAdjustmentLoading] = useState(false);
  const [adjustmentError, setAdjustmentError] = useState('');
  const [adjustmentSuccess, setAdjustmentSuccess] = useState('');

  // Filter current stock by product, variant, SKU, or product ID.
 const filteredStock = useMemo(() => {
  const query = stockSearch.trim().toLowerCase();

  return stockItems.filter((item) => {
    const threshold = getLowStockThreshold(
      item,
      defaultLowStockThreshold
    );
    const quantity = Number(item.stock_quantity ?? 0);

    const matchesSearch =
      !query ||
      [
        item.product_name,
        item.name,
        item.sku,
        item.product_id,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(query)
        );

    const isLowStock = quantity <= threshold;

    const matchesFilter =
      stockFilter === 'all' ||
      (stockFilter === 'low' && isLowStock) ||
      (stockFilter === 'available' && !isLowStock);

    return matchesSearch && matchesFilter;
  });
}, [
  stockItems,
  stockSearch,
  stockFilter,
  defaultLowStockThreshold,
]);

  const lowStockCount = useMemo(
    () =>
      stockItems.filter((item) => {
        const threshold = getLowStockThreshold(
          item,
          defaultLowStockThreshold
        );

        return Number(item.stock_quantity ?? 0) <= threshold;
      }).length,
    [stockItems, defaultLowStockThreshold]
  );

  // Load current stock.
  useEffect(() => {
    let active = true;

    const loadStock = async () => {
      setStockLoading(true);
      setStockError('');

      try {
        const result = await getInventoryStock({
          limit: 100,
          offset: 0,
        });

        if (active) {
          setStockItems(
            Array.isArray(result) ? result : result?.items || []
          );
          const threshold = result?.default_low_stock_threshold;
          setDefaultLowStockThreshold(
            threshold == null ? null : Number(threshold)
          );
        }
      } catch (requestError) {
        if (active) {
          setStockError(
            requestError.message || 'Unable to load current stock.'
          );
        }
      } finally {
        if (active) setStockLoading(false);
      }
    };

    loadStock();

    return () => {
      active = false;
    };
  }, [stockReload]);

  // Load inventory transaction history.
  useEffect(() => {
    let active = true;

    const loadTransactions = async () => {
      setLoading(true);
      setError('');

      try {
        const result = await getResource('inventory', {
          limit: 100,
          offset: 0,
        });

        if (active) {
          setItems(
            Array.isArray(result) ? result : result?.items || []
          );
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.message || 'Unable to load inventory transactions.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadTransactions();

    return () => {
      active = false;
    };
  }, [reload]);

  const transactionTypes = useMemo(
    () => [...new Set(items.map(getTransactionType))].sort(),
    [items]
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesType =
        typeFilter === 'all' ||
        getTransactionType(item) === typeFilter;

      const searchableText = [
        item.id,
        getProductName(item),
        getTransactionType(item),
        item.reference,
        item.reference_id,
        item.reference_type,
        item.notes,
        item.reason,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return matchesType && (!query || searchableText.includes(query));
    });
  }, [items, search, typeFilter]);

  const summary = useMemo(() => {
    const incoming = items.filter((item) => {
      const type = getTransactionType(item);
      return /in|restock|addition|received/.test(type);
    }).length;

    const outgoing = items.filter((item) => {
      const type = getTransactionType(item);
      return /out|sale|deduct|removal|dispatch/.test(type);
    }).length;

    return {
      total: items.length,
      incoming,
      outgoing,
    };
  }, [items]);

  const openAdjustmentForm = (item) => {
    setSelectedVariant(item);
    setAdjustmentAction('add');
    setAdjustmentQuantity('1');
    setAdjustmentNotes('');
    setAdjustmentError('');
    setAdjustmentSuccess('');
  };

  const closeAdjustmentForm = () => {
    if (adjustmentLoading) return;

    setSelectedVariant(null);
    setAdjustmentError('');
    setAdjustmentSuccess('');
  };

  const handleStockAdjustment = async (event) => {
    event.preventDefault();

    if (!selectedVariant) return;

    const quantity = Number(adjustmentQuantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setAdjustmentError('Enter a positive whole-number quantity.');
      return;
    }

    if (
      adjustmentAction === 'remove' &&
      quantity > Number(selectedVariant.stock_quantity ?? 0)
    ) {
      setAdjustmentError(
        'Removal quantity cannot exceed the available stock.'
      );
      return;
    }

    setAdjustmentLoading(true);
    setAdjustmentError('');
    setAdjustmentSuccess('');

    try {
      await adjustInventoryStock({
        variant_id: selectedVariant.id,
        action: adjustmentAction,
        quantity,
        notes: adjustmentNotes.trim() || null,
      });

      setAdjustmentSuccess('Stock adjusted successfully.');
      setSelectedVariant(null);
      setAdjustmentQuantity('1');
      setAdjustmentNotes('');

      // Reload both stock and transaction history.
      setStockReload((current) => current + 1);
      setReload((current) => current + 1);
    } catch (requestError) {
      setAdjustmentError(
        requestError.message || 'Unable to adjust stock. Please try again.'
      );
    } finally {
      setAdjustmentLoading(false);
    }
  };

  const closeTransactionDetails = () => setSelectedTransaction(null);

  const transactionValue = (value) =>
    value === null || value === undefined || value === '' ? '—' : String(value);

  return (
    <section className="module-page inventory-page">
      <style>{`
       
.inventory-page .transaction-modal-overlay,
.inventory-page .stock-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(20, 32, 24, 0.55);
  backdrop-filter: blur(3px);
}

.inventory-page .transaction-modal,
.inventory-page .stock-modal {
  width: 100%;
  max-width: 480px;
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  padding: 28px;
  border: 1px solid #E7EAE2;
  border-radius: 20px;
  background: #FFFFFF;
  box-shadow: 0 24px 70px rgba(18, 61, 43, 0.22);
}

.inventory-page .transaction-modal {
  max-width: 620px;
}

.inventory-page .transaction-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.inventory-page .transaction-detail-item {
  padding: 15px 16px;
  border: 1px solid #E7EAE2;
  border-radius: 12px;
  background: var(--page-background);
}

.inventory-page .transaction-detail-item.full {
  grid-column: 1 / -1;
}

.inventory-page .transaction-detail-label {
  display: block;
  margin-bottom: 5px;
  color: #5F6E64;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.inventory-page .transaction-detail-value {
  color: var(--brand-primary);
  font-size: 13.5px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

@media (max-width: 560px) {
  .inventory-page .transaction-detail-grid {
    grid-template-columns: 1fr;
  }

  .inventory-page .transaction-detail-item.full {
    grid-column: auto;
  }
}

.inventory-page .stock-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.inventory-page .stock-modal-header h3 {
  margin: 0;
  color: #263c30;
  font-size: 19px;
}

.inventory-page .stock-modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border: 1px solid #e1e6df;
  border-radius: 9px;
  background: #fff;
  color: #34453a;
  cursor: pointer;
  font-size: 21px;
}

.inventory-page .stock-modal-close:hover {
  background: #f3f6f1;
}

.inventory-page .stock-modal-product {
  padding: 16px;
  margin-bottom: 18px;
  border-radius: 12px;
  background: #FAF9F4;
  border: 1px solid #E7EAE2;
  color: #716F68;
  font-size: 13px;
  line-height: 1.7;
}
.inventory-page .inventory-stock-card .data-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
}

.inventory-page .inventory-stock-card .data-table th,
.inventory-page .inventory-stock-card .data-table td {
  padding: 12px 14px;
  vertical-align: middle;
}

.inventory-page .inventory-stock-card .data-table th:nth-child(1),
.inventory-page .inventory-stock-card .data-table td:nth-child(1) {
  width: 32%;
}

.inventory-page .inventory-stock-card .data-table th:nth-child(2),
.inventory-page .inventory-stock-card .data-table td:nth-child(2) {
  width: 14%;
}

.inventory-page .inventory-stock-card .data-table th:nth-child(3),
.inventory-page .inventory-stock-card .data-table td:nth-child(3) {
  width: 12%;
}

.inventory-page .inventory-stock-card .data-table th:nth-child(4),
.inventory-page .inventory-stock-card .data-table td:nth-child(4) {
  width: 14%;
}

.inventory-page .inventory-stock-card .data-table th:nth-child(5),
.inventory-page .inventory-stock-card .data-table td:nth-child(5) {
  width: 14%;
}

.inventory-page .inventory-stock-card .data-table th:nth-child(6),
.inventory-page .inventory-stock-card .data-table td:nth-child(6) {
  width: 100px;
}

.inventory-page .inventory-stock-card .data-table th:nth-child(7),
.inventory-page .inventory-stock-card .data-table td:nth-child(7) {
  width: 110px;
  text-align: right;
}

.inventory-page .transaction-incoming {
  background: #EDF6EB !important;
  color: #28653F !important;
  border: 1px solid #B7D9AD !important;
  border-radius: 9999px !important;
  padding: 4px 12px !important;
  font-size: 11.5px !important;
  font-weight: 600 !important;
  display: inline-flex !important;
  align-items: center !important;
  white-space: nowrap !important;
}

.inventory-page .transaction-outgoing {
  background: #FEF3C7 !important;
  color: #B45309 !important;
  border: 1px solid #FDE68A !important;
  border-radius: 9999px !important;
  padding: 4px 12px !important;
  font-size: 11.5px !important;
  font-weight: 600 !important;
  display: inline-flex !important;
  align-items: center !important;
  white-space: nowrap !important;
}
.inventory-page .stock-modal-product strong {
  display: block;
  color: var(--brand-primary);
  font-size: 14px;
  font-weight: 700;
}

.inventory-page .stock-modal .adjustment-form {
  display: grid;
  gap: 15px;
}
.inventory-page .inventory-low-stock-link {
  padding: 0;
  border: none;
  background: transparent;
  color: #D9A52E;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.inventory-page .inventory-low-stock-link:hover {
  color: #B5851E;
}

.inventory-page .stock-modal .adjustment-field {
  display: grid;
  gap: 7px;
}

.inventory-page .stock-modal .adjustment-field label {
  color: #586456;
  font-size: 12px;
  font-weight: 600;
}

.inventory-page .stock-modal .adjustment-field input,
.inventory-page .stock-modal .adjustment-field select,
.inventory-page .stock-modal .adjustment-field textarea {
  width: 100%;
  box-sizing: border-box;
  min-height: 42px;
  padding: 10px 12px;
  border: 1px solid #dfe5dd;
  border-radius: 9px;
  background: #fff;
  color: #34453a;
  font: inherit;
  font-size: 13px;
}

.inventory-page .stock-modal .adjustment-field textarea {
  min-height: 85px;
  resize: vertical;
}

.inventory-page .stock-modal .adjustment-field input:focus,
.inventory-page .stock-modal .adjustment-field select:focus,
.inventory-page .stock-modal .adjustment-field textarea:focus {
  outline: 2px solid #cbd8c7;
  outline-offset: 1px;
}

@media (max-width: 480px) {
  .inventory-page .transaction-modal-overlay,
.inventory-page .stock-modal-overlay {
    padding: 12px;
  }

  .inventory-page .transaction-modal,
.inventory-page .stock-modal {
    padding: 18px;
    max-height: calc(100vh - 24px);
  }
}

      `}</style>

      <AyurvedicHeroBanner
        eyebrow="AUMVEDA WAREHOUSE & STOCK"
        title="Inventory & Stock Movement"
        description="Track herbal supply levels, adjust batch quantities, monitor threshold alerts, and review movements."
        badgeText={`${stockItems.length} Variants`}
        doodle="tonic"
      />

      {adjustmentSuccess && (
        <div className="inventory-success" role="status">
          {adjustmentSuccess}
        </div>
      )}

      <div className="inventory-summary">
        <div className="inventory-stat">
          <div className="inventory-stat-label">Total transactions</div>
          <div className="inventory-stat-value">{summary.total}</div>
        </div>

        <div className="inventory-stat">
          <div className="inventory-stat-label">Incoming transactions</div>
          <div className="inventory-stat-value">{summary.incoming}</div>
        </div>

        <div className="inventory-stat">
          <div className="inventory-stat-label">Outgoing transactions</div>
          <div className="inventory-stat-value">{summary.outgoing}</div>
        </div>
      </div>

      <div className="module-card inventory-stock-card">
        <div className="inventory-toolbar">
          <div>
            <h3>Current Stock</h3>
           <p className="inventory-count">
  {stockItems.length} product variants ·{' '}
  <button
    type="button"
    className="inventory-low-stock-link"
    onClick={() =>
      setStockFilter((current) =>
        current === 'low' ? 'all' : 'low'
      )
    }
  >
    {lowStockCount} low-stock items
  </button>
</p>
          </div>

          <div className="inventory-controls">
            <input
              type="search"
              value={stockSearch}
              onChange={(event) => setStockSearch(event.target.value)}
              placeholder="Search product or SKU..."
              aria-label="Search current stock"
            />
<select
  value={stockFilter}
  onChange={(event) => setStockFilter(event.target.value)}
  aria-label="Filter stock status"
>
  <option value="all">All stock</option>
  <option value="low">Low stock</option>
  <option value="available">In stock</option>
</select>
            <button
              type="button"
              className="inventory-refresh"
              onClick={() => setStockReload((current) => current + 1)}
              disabled={stockLoading}
            >
              {stockLoading ? 'Loading…' : 'Refresh stock'}
            </button>
          </div>
        </div>

        {stockLoading ? (
          <div className="loading-state">Loading current stock...</div>
        ) : stockError ? (
          <div className="inventory-error" role="alert">
            <div>{stockError}</div>
            <button
              type="button"
              className="inventory-retry"
              onClick={() => setStockReload((current) => current + 1)}
            >
              Try again
            </button>
          </div>
        ) : filteredStock.length === 0 ? (
          <div className="inventory-empty">
            No matching stock records found.
          </div>
        ) : (
          <AdminTableWrapper className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product / Variant</th>
                  <th>SKU</th>
                  <th>Price</th>
<th>Available stock</th>
<th>Low-stock threshold</th>
<th>Status</th>
<th>Action</th>                
                </tr>
              </thead>

              <tbody>
                {filteredStock.map((item) => {
                  const quantity = Number(item.stock_quantity ?? 0);
                  const threshold = getLowStockThreshold(
                    item,
                    defaultLowStockThreshold
                  );

                  return (
                    <tr key={item.id}>
                      <td className="admin-name-cell">
                        <div>
                          <strong title={item.product_name || 'Unknown product'}>
                            {item.product_name || 'Unknown product'}
                          </strong>
                          <div className="transaction-id" title={item.name || 'Unnamed variant'}>
                            {item.name || 'Unnamed variant'}
                          </div>
                        </div>
                      </td>

                      <td className="admin-id-cell" title={item.sku || ''}>{item.sku || '—'}</td>

                      <td className="admin-number-cell">
                        {item.price == null
                          ? '—'
                          : `₹${Number(item.price).toLocaleString('en-IN')}`}
                      </td>

                      <td className="admin-number-cell">{quantity}</td>

<td className="admin-number-cell">{threshold} units</td>

<td className="admin-status-cell">
  <span
    className={`transaction-type ${
      quantity <= threshold
        ? 'stock-low'
        : 'stock-available'
    }`}
  >
    {quantity <= threshold ? 'Low stock' : 'In stock'}
  </span>
</td>

                      <td className="admin-actions-cell">
                        <button
                          type="button"
                          className="inventory-refresh"
                          onClick={() => openAdjustmentForm(item)}
                          disabled={adjustmentLoading}
                        >
                          Adjust Stock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableWrapper>
        )}
      </div>

      

{selectedTransaction && (
  <div
    className="transaction-modal-overlay"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) {
        closeTransactionDetails();
      }
    }}
  >
    <div
      className="transaction-modal stock-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transaction-modal-title"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className="stock-modal-header">
        <div>
          <h3 id="transaction-modal-title">Inventory Transaction Details</h3>
          <p className="inventory-count" style={{ marginTop: 5 }}>
            Complete information for this stock movement
          </p>
        </div>

        <button
          type="button"
          className="stock-modal-close"
          aria-label="Close transaction details"
          onClick={closeTransactionDetails}
        >
          ×
        </button>
      </div>

      <div className="transaction-detail-grid">
        <div className="transaction-detail-item">
          <span className="transaction-detail-label">Transaction ID</span>
          <span className="transaction-detail-value">{transactionValue(selectedTransaction.id)}</span>
        </div>
        <div className="transaction-detail-item">
          <span className="transaction-detail-label">Transaction Type</span>
          <span className="transaction-detail-value">{transactionValue(getTransactionType(selectedTransaction))}</span>
        </div>
        <div className="transaction-detail-item">
          <span className="transaction-detail-label">Product</span>
          <span className="transaction-detail-value">{transactionValue(selectedTransaction.product_name || selectedTransaction.product?.name)}</span>
        </div>
        <div className="transaction-detail-item">
          <span className="transaction-detail-label">Variant</span>
          <span className="transaction-detail-value">{transactionValue(selectedTransaction.variant_name || selectedTransaction.variant_id)}</span>
        </div>
        <div className="transaction-detail-item">
          <span className="transaction-detail-label">SKU</span>
          <span className="transaction-detail-value">{transactionValue(selectedTransaction.sku)}</span>
        </div>
        <div className="transaction-detail-item">
          <span className="transaction-detail-label">Quantity Change</span>
          <span className="transaction-detail-value">{transactionValue(getQuantity(selectedTransaction))}</span>
        </div>
        <div className="transaction-detail-item">
          <span className="transaction-detail-label">Reference Type</span>
          <span className="transaction-detail-value">{transactionValue(selectedTransaction.reference_type)}</span>
        </div>
        <div className="transaction-detail-item">
          <span className="transaction-detail-label">Reference ID</span>
          <span className="transaction-detail-value">{transactionValue(selectedTransaction.reference_id || selectedTransaction.reference)}</span>
        </div>
        <div className="transaction-detail-item full">
          <span className="transaction-detail-label">Reason / Notes</span>
          <span className="transaction-detail-value">{transactionValue(selectedTransaction.notes || selectedTransaction.reason)}</span>
        </div>
        <div className="transaction-detail-item full">
          <span className="transaction-detail-label">Date</span>
          <span className="transaction-detail-value">{formatDate(selectedTransaction.created_at || selectedTransaction.transaction_date)}</span>
        </div>
      </div>
    </div>
  </div>
)}


{selectedVariant && (
  <div
    className="stock-modal-overlay"
    onMouseDown={(event) => {
      if (
        event.target === event.currentTarget &&
        !adjustmentLoading
      ) {
        closeAdjustmentForm();
      }
    }}
  >
    <div
      className="stock-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-modal-title"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className="stock-modal-header">
        <div>
          <h3 id="stock-modal-title">Adjust Stock</h3>
          <p className="inventory-count" style={{ marginTop: 5 }}>
            Update available inventory
          </p>
        </div>

        <button
          type="button"
          className="stock-modal-close"
          aria-label="Close stock adjustment"
          onClick={closeAdjustmentForm}
          disabled={adjustmentLoading}
        >
          ×
        </button>
      </div>

      <div className="stock-modal-product">
        <strong>
          {selectedVariant.product_name || 'Unknown product'}
        </strong>
        Variant: {selectedVariant.name || 'Unnamed variant'}
        <br />
        SKU: {selectedVariant.sku || '—'}
        <br />
        Available stock:{' '}
        <strong>{selectedVariant.stock_quantity ?? 0} units</strong>
      </div>

      <form
        className="adjustment-form"
        onSubmit={handleStockAdjustment}
      >
        <div className="adjustment-field">
          <label htmlFor="adjustment-action">Adjustment type</label>
          <select
            id="adjustment-action"
            value={adjustmentAction}
            onChange={(event) =>
              setAdjustmentAction(event.target.value)
            }
            disabled={adjustmentLoading}
          >
            <option value="add">Add Stock</option>
            <option value="remove">Remove Stock</option>
          </select>
        </div>

        <div className="adjustment-field">
          <label htmlFor="adjustment-quantity">Quantity *</label>
          <input
            id="adjustment-quantity"
            type="number"
            min="1"
            step="1"
            required
            value={adjustmentQuantity}
            onChange={(event) =>
              setAdjustmentQuantity(event.target.value)
            }
            disabled={adjustmentLoading}
          />
        </div>

        <div className="adjustment-field">
          <label htmlFor="adjustment-notes">Reason / Notes</label>
          <textarea
            id="adjustment-notes"
            maxLength={500}
            value={adjustmentNotes}
            onChange={(event) =>
              setAdjustmentNotes(event.target.value)
            }
            placeholder="Enter the reason for this adjustment"
            disabled={adjustmentLoading}
          />
        </div>

        {adjustmentError && (
          <div className="inventory-error" role="alert">
            {adjustmentError}
          </div>
        )}

        <div className="adjustment-actions">
          <button
            type="submit"
            className="adjustment-primary"
            disabled={adjustmentLoading}
          >
            {adjustmentLoading ? 'Saving…' : 'Save Adjustment'}
          </button>

          <button
            type="button"
            className="inventory-refresh"
            onClick={closeAdjustmentForm}
            disabled={adjustmentLoading}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  </div>
)}


      <div className="module-card">
        <div className="inventory-toolbar">
          <span className="inventory-count">
            Showing {loading ? '…' : filteredItems.length} of {items.length} transactions
          </span>

          <div className="inventory-controls">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search transactions…"
              aria-label="Search inventory transactions"
            />

            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              aria-label="Filter transaction type"
            >
              <option value="all">All types</option>
              {transactionTypes.map((type) => (
                <option key={type} value={type}>
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="inventory-refresh"
              onClick={() => {
                setReload((current) => current + 1);
                setStockReload((current) => current + 1);
              }}
              disabled={loading || stockLoading}
            >
              {loading || stockLoading ? 'Loading…' : 'Refresh'}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">Loading inventory transactions…</div>
        ) : error ? (
          <div className="inventory-error" role="alert">
            <div>{error}</div>
            <button
              type="button"
              className="inventory-retry"
              onClick={() => setReload((current) => current + 1)}
            >
              Try again
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="inventory-empty">
            <svg
              width="42"
              height="42"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ color: '#9aa795' }}
              aria-hidden="true"
            >
              <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z" />
              <path d="M4.2 7.6 12 12l7.8-4.4M12 12v9M8 5.3l8 4.5" />
            </svg>

            <h3>
              {items.length === 0
                ? 'No inventory transactions yet'
                : 'No matching transactions'}
            </h3>

            <p>
              {items.length === 0
                ? 'Inventory movements will appear here when transactions are recorded.'
                : 'Try changing your search or transaction type filter.'}
            </p>
          </div>
        ) : (
          <AdminTableWrapper className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Transaction</th>
                  <th>Product / Variant ID</th>
                  <th>Type</th>
                  <th>Quantity change</th>
                  <th>Reference / Reason</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredItems.map((item, index) => {
                  const quantity = getQuantity(item);

                  return (
                    <tr
                      key={item.id ?? `${getProductName(item)}-${index}`}
                    >
                      <td className="admin-id-cell" title={item.id ?? ''}>
                        <span className="transaction-id">
                          {item.id ?? '—'}
                        </span>
                      </td>

                      <td className="admin-name-cell" title={`${item.product_name || getProductName(item)} ${item.variant_name || item.variant_id || ''}`.trim()}>
  <div>
    <strong>{item.product_name || getProductName(item)}</strong>
    <div className="transaction-id">
      {item.variant_name || item.variant_id || '—'}
    </div>
    {item.sku && (
      <div className="transaction-id">
        SKU: {item.sku}
      </div>
    )}
  </div>
</td>

                      <td className="admin-status-cell">
  <span
    className={`transaction-type ${
      /in|restock|addition|received/.test(
        getTransactionType(item)
      )
        ? 'transaction-incoming'
        : /out|sale|deduct|removal|dispatch/.test(
            getTransactionType(item)
          )
          ? 'transaction-outgoing'
          : ''
    }`}
  >
    {getTransactionType(item)}
  </span>
</td>
                      <td className="admin-number-cell">
                        {quantity == null
                          ? '—'
                          : Number(quantity) > 0
                            ? `+${quantity}`
                            : quantity}
                      </td>

                      <td className="admin-id-cell" title={item.notes || item.reference_type || item.reference_id || ''}>
  {item.notes ||
    item.reference_type ||
    item.reference_id ||
    '—'}
</td>

                      <td className="admin-number-cell">
                        {formatDate(item.created_at || item.transaction_date)}
                      </td>

                      <td className="admin-actions-cell">
                        <button
                          type="button"
                          className="inventory-refresh"
                          onClick={() => setSelectedTransaction(item)}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableWrapper>
        )}
      </div>
    </section>
  );
}
