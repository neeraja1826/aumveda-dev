import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  createVendorBill,
  createVendorPayout,
  getResource,
  getFinanceRecords,
  getVendorPayoutEligibility,
  updateVendorBillStatus,
} from '../services/adminService.js';
import CalendarDatePicker from '../components/CalendarDatePicker.jsx';
import { AyurvedicHeroBanner } from '../components/AyurvedicDoodles.jsx';

const sections = [
  [
    'vendor-ledger',
    'Vendor Ledger',
    'Review sales, commissions, returns, and bill status.',
  ],
  [
    'vendor-payouts',
    'Vendor Payouts',
    'Review generated bills and payment status.',
  ],
];

const pageSize = 50;
const emptyRecords = [];
const payoutSettlementColumns = [
  'record_type',
  'payout_id',
  'vendor_name',
  'settlement_period',
  'order_count',
  'gross_sales',
  'admin_commission',
  'return_adjustments',
  'net_payout',
  'status',
];
const inrColumns = new Set([
  'unit_price',
  'total_price',
  'vendor_payable',
  'vendor_payable_amount',
  'admin_commission',
  'unpaid_balance',
  'available_amount',
  'gross_sales',
  'deductions',
  'return_adjustments',
  'adjustment_amount',
  'net_payout',
]);
const internalLedgerColumns = [
  'vendor_name',
  'entry_type',
  'order_id',
  'product_name',
  'quantity',
  'created_at',
  'status',
  'billing_status',
  'total_price',
  'admin_commission',
  'vendor_payable',
];

function formatColumnName(value) {
  const labels = {
    admin_commission: 'Admin Commission',
    billing_status: 'Bill Status',
    entry_type: 'Entry Type',
    order_id: 'Order ID',
    order_item_id: 'Order Item ID',
    order_number: 'Order Number',
    record_type: 'Record Type',
    return_adjustments: 'Return Adjustments',
    vendor_id: 'Vendor ID',
  };
  if (labels[value]) return labels[value];

  return String(value)
    .replaceAll('_', ' ')
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatValue(value, column) {
  if (value == null || value === '') return '—';

  if (column === 'entry_type') {
    return {
      sale: 'Sale',
      return: 'Return / Refund',
      exchange: 'Exchange',
    }[value] || formatColumnName(value);
  }

  if (column === 'record_type') {
    return {
      bill: 'Vendor bill',
      transfer: 'Recorded transfer',
      unbilled: 'Unbilled balance',
    }[value] || formatColumnName(value);
  }

  if (column === 'status' || column === 'payout_status') {
    return formatColumnName(value);
  }

  if (inrColumns.has(column)) {
    return formatInr(value);
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  if (
    typeof value === 'string' &&
    /(^|_)(created_at|updated_at|processed_at|paid_at|date)$/.test(
      column
    )
  ) {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }

  return String(value);
}

function getVisibleColumns(items) {
  const sensitiveColumn = /password|secret|token|credential|authorization|cvv|card|bank|account|raw|payload/i;
  const columns = new Set(
    items.flatMap((item) => Object.keys(item))
  );

  return [...columns].filter(
    (column) => !sensitiveColumn.test(column)
  );
}

function getSearchableValue(item, fieldPattern) {
  return Object.entries(item)
    .filter(([key]) => fieldPattern.test(key))
    .map(([, value]) => String(value ?? ''))
    .join(' ')
    .toLowerCase();
}

function formatInr(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return '—';

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatSettlementPeriod(item) {
  const formatDate = (value) => {
    if (!value) return '—';
    const date = new Date(`${value}T00:00:00`);

    return Number.isNaN(date.getTime())
      ? '—'
      : date.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        });
  };
  const start = formatDate(item.settlement_start);
  const end = formatDate(item.settlement_end);

  if (start === '—') return end;
  if (end === '—' || start === end) return start;
  return `${start}–${end}`;
}

function getExportValue(value, column, format) {
  if (value == null || value === '') return '';

  if (
    format === 'excel' &&
    (inrColumns.has(column) || column === 'quantity' || column === 'order_count')
  ) {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }

  if (format === 'pdf' && inrColumns.has(column)) {
    const amount = Number(value);
    if (Number.isFinite(amount)) {
      return `INR ${amount.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
  }

  return formatValue(value, column);
}

function sumInrField(items, field) {
  const cents = items.reduce((total, item) => {
    const amount = Number(item[field]);
    return total + (Number.isFinite(amount) ? Math.round(amount * 100) : 0);
  }, 0);

  return cents / 100;
}

function toExcelColumnName(index) {
  let name = '';
  let value = index + 1;

  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }

  return name;
}

function escapeXml(value) {
  const text = [...String(value)]
    .filter((character) => {
      const codePoint = character.codePointAt(0);
      return codePoint === 9 || codePoint === 10 || codePoint === 13 || codePoint >= 32;
    })
    .join('');

  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function createExcelCell(value, reference) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${reference}" t="n"><v>${value}</v></c>`;
  }

  return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

async function createExcelBlob(columns, rows) {
  const { strToU8, zipSync } = await import('fflate');
  const lastColumn = toExcelColumnName(columns.length - 1);
  const lastRow = rows.length;
  const sheetRows = rows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) =>
      createExcelCell(
        value,
        `${toExcelColumnName(columnIndex)}${rowIndex + 1}`
      )
    ).join('');

    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  const files = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Finance" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${lastColumn}${lastRow}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${columns.map((_, index) => `<col min="${index + 1}" max="${index + 1}" width="20" customWidth="1"/>`).join('')}</cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:${lastColumn}${lastRow}"/></worksheet>`,
  };
  const zipped = zipSync(
    Object.fromEntries(
      Object.entries(files).map(([path, contents]) => [
        path,
        strToU8(contents),
      ])
    ),
    { level: 6 }
  );

  return new Blob([zipped], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function getSummaryParams(dateFrom, dateTo) {
  return {
    ...(dateFrom ? { date_from: dateFrom } : {}),
    ...(dateTo ? { date_to: dateTo } : {}),
  };
}

export default function Finance() {
  const location = useLocation();
  const navigate = useNavigate();
  const [section, setSection] = useState(() =>
    sections.some(([id]) => id === location.state?.financeSection)
      ? location.state.financeSection
      : 'vendor-ledger'
  );
  const [recordsState, setRecordsState] = useState({
    requestKey: '',
    items: [],
    total: 0,
    totals: null,
    error: '',
  });
  const [status, setStatus] = useState('');
  const [statuses, setStatuses] = useState([]);
  const [vendorSearch, setVendorSearch] = useState('');
  const [vendorFilterId, setVendorFilterId] = useState('');
  const [vendorOptionsState, setVendorOptionsState] = useState({
    items: [],
    loading: true,
    error: '',
  });
  const [orderSearch, setOrderSearch] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [returnFilter, setReturnFilter] = useState('all');
  const [billingStatus, setBillingStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [reload, setReload] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportIncludeCommission, setExportIncludeCommission] = useState(true);
  const [exportFormat, setExportFormat] = useState('excel');
  const [payoutFormOpen, setPayoutFormOpen] = useState(false);
  const [payoutVendorSearch, setPayoutVendorSearch] = useState('');
  const [payoutVendorState, setPayoutVendorState] = useState({
    queryKey: '',
    items: [],
    error: '',
  });
  const [payoutVendorId, setPayoutVendorId] = useState('');
  const [payoutBalanceState, setPayoutBalanceState] = useState({
    vendorId: '',
    data: null,
    error: '',
  });
  const [payoutOrderItemIds, setPayoutOrderItemIds] = useState([]);
  const [payoutReference, setPayoutReference] = useState('');
  const [payoutSubmitError, setPayoutSubmitError] = useState('');
  const [payoutSubmitMessage, setPayoutSubmitMessage] = useState('');
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [billSubmitting, setBillSubmitting] = useState(false);
  const [billFeedback, setBillFeedback] = useState({
    type: '',
    message: '',
  });
  const [billPreviewOpen, setBillPreviewOpen] = useState(false);
  const [billPreviewState, setBillPreviewState] = useState({
    loading: false,
    error: '',
    entries: [],
    entryCount: 0,
    totals: null,
  });
  const [billStatusUpdate, setBillStatusUpdate] = useState({
    billId: '',
    error: '',
  });

  const invalidDateRange = Boolean(
    dateFrom && dateTo && dateFrom > dateTo
  );
  const recordsRequestKey = JSON.stringify([
    section,
    status,
    section === 'vendor-payouts' || section === 'vendor-ledger'
      ? vendorFilterId
      : '',
    dateFrom,
    dateTo,
    section === 'vendor-ledger' ? returnFilter : '',
    section === 'vendor-ledger' ? billingStatus : '',
    offset,
    reload,
  ]);
  const recordsStateIsCurrent =
    recordsState.requestKey === recordsRequestKey;
  const items = recordsStateIsCurrent
    ? recordsState.items
    : emptyRecords;
  const total = recordsStateIsCurrent ? recordsState.total : 0;
  const ledgerTotals = recordsStateIsCurrent
    ? recordsState.totals
    : null;
  const recordsLoading =
    !invalidDateRange && !recordsStateIsCurrent;
  const recordsError = invalidDateRange
    ? 'The start date must be on or before the end date.'
    : recordsStateIsCurrent
      ? recordsState.error
      : '';

  useEffect(() => {
    let active = true;

    async function loadVendorOptions() {
      try {
        const vendors = [];
        let expectedTotal = null;

        while (expectedTotal === null || vendors.length < expectedTotal) {
          const result = await getResource('vendors', {
            limit: 100,
            offset: vendors.length,
          });
          const resultTotal = Number(result?.total);

          if (
            !Array.isArray(result?.items) ||
            !Number.isInteger(resultTotal) ||
            resultTotal < 0 ||
            (expectedTotal !== null && resultTotal !== expectedTotal)
          ) {
            throw new Error('The vendor list response is invalid.');
          }

          expectedTotal = resultTotal;
          vendors.push(...result.items);

          if (
            result.items.length === 0 &&
            vendors.length < expectedTotal
          ) {
            throw new Error('The vendor list could not be fully loaded.');
          }
        }

        const options = vendors
          .filter((vendor) => vendor?.id)
          .map((vendor) => ({
            id: String(vendor.id),
            name:
              vendor.business_name ||
              vendor.legal_name ||
              String(vendor.id),
          }))
          .sort((left, right) => left.name.localeCompare(right.name));

        if (active) {
          setVendorOptionsState({
            items: options,
            loading: false,
            error: '',
          });
        }
      } catch (requestError) {
        if (active) {
          setVendorOptionsState({
            items: [],
            loading: false,
            error: requestError.message || 'Unable to load vendors.',
          });
        }
      }
    }

    loadVendorOptions();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (invalidDateRange) {
      return () => {
        active = false;
      };
    }

    const recordsSection = section === 'vendor-payouts'
      ? 'vendor-payouts/overview'
      : section;
    const recordsParams = {
      ...getSummaryParams(dateFrom, dateTo),
      ...(status ? { status } : {}),
      ...((section === 'vendor-payouts' ||
        section === 'vendor-ledger') &&
      vendorFilterId
        ? { vendor_id: vendorFilterId }
        : {}),
      ...(section === 'vendor-ledger' && returnFilter !== 'all'
        ? { entry_type: returnFilter }
        : {}),
      ...(section === 'vendor-ledger' && billingStatus
        ? { billing_status: billingStatus }
        : {}),
    };
    getFinanceRecords(recordsSection, {
      ...recordsParams,
      limit: section === 'vendor-ledger' ? 100 : pageSize,
      offset: section === 'vendor-ledger' ? 0 : offset,
    })
      .then(async (result) => {
        if (!Array.isArray(result?.items)) {
          throw new Error('The finance records response is invalid.');
        }

        const resultTotal = Number(result.total);

        if (!Number.isInteger(resultTotal) || resultTotal < 0) {
          throw new Error('The finance record count is invalid.');
        }

        let resultItems = result.items;
        if (section === 'vendor-ledger') {
          resultItems = [...resultItems];
          while (active && resultItems.length < resultTotal) {
            const nextResult = await getFinanceRecords(recordsSection, {
              ...recordsParams,
              limit: 100,
              offset: resultItems.length,
            });
            const nextTotal = Number(nextResult?.total);

            if (
              !Array.isArray(nextResult?.items) ||
              nextTotal !== resultTotal
            ) {
              throw new Error(
                'The vendor ledger changed or could not be read consistently. Refresh and try again.'
              );
            }
            if (nextResult.items.length === 0) {
              throw new Error(
                'The vendor ledger did not return all matching records. Refresh and try again.'
              );
            }

            resultItems.push(...nextResult.items);
          }
        }
        if (!active) return;

        let resultTotals = null;
        if (section === 'vendor-ledger') {
          resultTotals = result.totals;
          if (
            !resultTotals ||
            ['gross_sales', 'admin_commission', 'return_adjustments', 'vendor_payable']
              .some((field) => !Number.isFinite(Number(resultTotals[field])))
          ) {
            throw new Error('The vendor ledger totals are invalid.');
          }
        }

        if (active) {
          setRecordsState({
            requestKey: recordsRequestKey,
            items: resultItems,
            total: resultTotal,
            totals: resultTotals,
            error: '',
          });

          if (!status) {
            setStatuses(
              [...new Set(
                resultItems
                  .map((item) => item.status)
                  .filter((value) => value != null && value !== '')
                  .map(String)
              )].sort()
            );
          }
        }
      })
      .catch((requestError) => {
        if (active) {
          setRecordsState({
            requestKey: recordsRequestKey,
            items: [],
            total: 0,
            totals: null,
            error:
              requestError.message || 'Unable to load finance records.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [
    section,
    status,
    vendorFilterId,
    dateFrom,
    dateTo,
    returnFilter,
    billingStatus,
    offset,
    reload,
    invalidDateRange,
    recordsRequestKey,
  ]);

  useEffect(() => {
    if (!payoutFormOpen) return undefined;

    let active = true;
    const queryKey = `open:${payoutVendorSearch.trim()}`;
    const timer = window.setTimeout(() => {
      getResource('vendors', {
        search: payoutVendorSearch.trim(),
        limit: 20,
        offset: 0,
      })
        .then((result) => {
          if (!Array.isArray(result?.items)) {
            throw new Error('The vendor list response is invalid.');
          }

          if (active) {
            setPayoutVendorState({
              queryKey,
              items: result.items,
              error: '',
            });
          }
        })
        .catch((requestError) => {
          if (active) {
            setPayoutVendorState({
              queryKey,
              items: [],
              error:
                requestError.message || 'Unable to load vendors.',
            });
          }
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [payoutFormOpen, payoutVendorSearch]);

  useEffect(() => {
    if (!payoutVendorId) return undefined;

    let active = true;
    getVendorPayoutEligibility(payoutVendorId)
      .then((result) => {
        const availableAmount = Number(
          result?.available_amount
        );
        if (
          String(result?.vendor_id) !== payoutVendorId ||
          !Number.isFinite(availableAmount) ||
          availableAmount < 0 ||
          !Array.isArray(result?.eligible_items) ||
          result.eligible_items.some(
            (item) =>
              !item?.id ||
              !Number.isFinite(Number(item.vendor_payable)) ||
              Number(item.vendor_payable) < 0
          )
        ) {
          throw new Error(
            'The vendor payout balance response is invalid.'
          );
        }

        if (active) {
          setPayoutBalanceState({
            vendorId: payoutVendorId,
            data: result,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setPayoutBalanceState({
            vendorId: payoutVendorId,
            data: null,
            error:
              requestError.message ||
              'Unable to load the vendor payout balance.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [payoutVendorId]);

  const columns = useMemo(() => {
    if (section === 'vendor-payouts') {
      return payoutSettlementColumns;
    }

    if (section === 'vendor-ledger') {
      return internalLedgerColumns;
    }

    return getVisibleColumns(items);
  }, [items, section]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    const vendorQuery = vendorSearch.trim().toLowerCase();
    const orderQuery = orderSearch.trim().toLowerCase();

    return items.filter((item) => {
      const visibleValues = columns
        .map((column) => String(item[column] ?? ''))
        .join(' ')
        .toLowerCase();

      return (
        (!query || visibleValues.includes(query)) &&
        (
          !vendorQuery ||
          section === 'vendor-payouts' ||
          section === 'vendor-ledger' ||
          getSearchableValue(item, /vendor/i).includes(vendorQuery)
        ) &&
        (
          !orderQuery ||
          getSearchableValue(item, /order|reference/i).includes(orderQuery)
        )
      );
    });
  }, [columns, items, orderSearch, search, section, vendorSearch]);

  const payoutVendorQueryKey = `open:${payoutVendorSearch.trim()}`;
  const payoutVendorStateIsCurrent =
    payoutVendorState.queryKey === payoutVendorQueryKey;
  const payoutVendorOptions = payoutVendorStateIsCurrent
    ? payoutVendorState.items
    : [];
  const payoutVendorLoading =
    payoutFormOpen && !payoutVendorStateIsCurrent;
  const payoutVendorError = payoutVendorStateIsCurrent
    ? payoutVendorState.error
    : '';
  const payoutBalanceIsCurrent =
    payoutBalanceState.vendorId === payoutVendorId;
  const payoutBalance = payoutBalanceIsCurrent
    ? payoutBalanceState.data
    : null;
  const selectedPayoutItems = (payoutBalance?.eligible_items || [])
    .filter((item) => payoutOrderItemIds.includes(String(item.id)));
  const payoutAmountCents = selectedPayoutItems.reduce(
    (totalCents, item) =>
      totalCents + Math.round(Number(item.vendor_payable) * 100),
    0
  );
  const payoutAmount = payoutAmountCents / 100;
  const payoutBalanceLoading =
    Boolean(payoutVendorId) && !payoutBalanceIsCurrent;
  const payoutBalanceError = payoutBalanceIsCurrent
    ? payoutBalanceState.error
    : '';

  function resetPage() {
    setOffset(0);
  }

  function closePayoutForm() {
    setPayoutFormOpen(false);
    setPayoutVendorSearch('');
    setPayoutVendorId('');
    setPayoutOrderItemIds([]);
    setPayoutReference('');
    setPayoutSubmitError('');
    setPayoutSubmitMessage('');
    setPayoutBalanceState({
      vendorId: '',
      data: null,
      error: '',
    });
  }

  async function handleRecordPayout(event) {
    event.preventDefault();
    if (payoutSubmitting) return;

    const availableAmount = Number(
      payoutBalance?.available_amount
    );
    const requestedAmount = payoutAmount;
    if (
      !payoutVendorId ||
      !Number.isFinite(requestedAmount) ||
      requestedAmount <= 0 ||
      payoutOrderItemIds.length === 0 ||
      !Number.isFinite(availableAmount) ||
      payoutAmountCents > Math.round(availableAmount * 100)
    ) {
      setPayoutSubmitError(
        'Select unpaid orders within the vendor’s available confirmed balance.'
      );
      return;
    }

    if (!payoutReference.trim()) {
      setPayoutSubmitError(
        'Enter the actual bank or UPI transfer reference.'
      );
      return;
    }

    const selectedVendor = payoutVendorOptions.find(
      (vendor) => String(vendor.id) === payoutVendorId
    );
    const vendorName =
      selectedVendor?.business_name ||
      selectedVendor?.legal_name ||
      payoutVendorId;
    const confirmed = window.confirm(
      `Confirm ₹${requestedAmount.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} was already transferred to ${vendorName} for ${payoutOrderItemIds.length} selected order item(s)?`
    );
    if (!confirmed) return;

    setPayoutSubmitting(true);
    setPayoutSubmitError('');
    setPayoutSubmitMessage('');

    try {
      const result = await createVendorPayout({
        vendor_id: payoutVendorId,
        amount: requestedAmount.toFixed(2),
        payment_reference: payoutReference.trim(),
        order_item_ids: payoutOrderItemIds,
      });
      const payout = result?.payout;

      if (
        !payout ||
        payout.status !== 'paid' ||
        String(payout.vendor_id) !== payoutVendorId
      ) {
        throw new Error(
          'The completed payout could not be confirmed. Refresh and verify before retrying.'
        );
      }

      setPayoutBalanceState((current) =>
        current.vendorId === payoutVendorId
          ? {
              ...current,
              data: {
                ...current.data,
                available_amount: result.available_amount,
              },
            }
          : current
      );
      setPayoutOrderItemIds([]);
      setPayoutReference('');
      setPayoutSubmitMessage(
        `Recorded ₹${Number(payout.amount).toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} transferred to ${vendorName}.`
      );
      setReload((current) => current + 1);
    } catch (requestError) {
      setPayoutSubmitError(
        requestError.message || 'Unable to record vendor payout.'
      );
    } finally {
      setPayoutSubmitting(false);
    }
  }

  async function handleGenerateBill() {
    if (billSubmitting || billPreviewState.loading) return;

    if (!vendorFilterId || !dateFrom || !dateTo || invalidDateRange) {
      setBillFeedback({
        type: 'error',
        message: 'Select a vendor and a valid start and end date first.',
      });
      return;
    }

    setBillFeedback({ type: '', message: '' });
    setBillPreviewOpen(true);
    setBillPreviewState({
      loading: true,
      error: '',
      entries: [],
      entryCount: 0,
      totals: null,
    });

    try {
      const entries = [];
      let offsetValue = 0;
      let expectedTotal = null;

      do {
        const result = await getFinanceRecords('vendor-ledger', {
          ...getSummaryParams(dateFrom, dateTo),
          vendor_id: vendorFilterId,
          billing_status: 'unbilled',
          limit: 100,
          offset: offsetValue,
        });
        const resultTotal = Number(result?.total);

        if (
          !Array.isArray(result?.items) ||
          !Number.isInteger(resultTotal) ||
          resultTotal < 0 ||
          (expectedTotal !== null && resultTotal !== expectedTotal)
        ) {
          throw new Error(
            'The bill preview records changed or could not be read consistently. Refresh and try again.'
          );
        }

        expectedTotal = resultTotal;
        for (const entry of result.items) {
          if (!entry || typeof entry.billable !== 'boolean') {
            throw new Error('A bill preview record is invalid.');
          }
          if (!entry.billable) continue;

          if (
            ['gross_sales', 'admin_commission', 'adjustment_amount', 'vendor_payable']
              .some((field) => !Number.isFinite(Number(entry[field])))
          ) {
            throw new Error('A bill preview amount is invalid.');
          }
          entries.push(entry);
        }

        offsetValue += result.items.length;
        if (result.items.length === 0 && offsetValue < expectedTotal) {
          throw new Error(
            'The bill preview did not return all matching records. Refresh and try again.'
          );
        }
      } while (offsetValue < expectedTotal);

      const totals = {
        gross_sales: sumInrField(entries, 'gross_sales'),
        admin_commission: sumInrField(entries, 'admin_commission'),
        return_adjustments: sumInrField(entries, 'adjustment_amount'),
        vendor_payable: sumInrField(entries, 'vendor_payable'),
      };

      if (entries.length === 0) {
        setBillPreviewState({
          loading: false,
          error: 'There are no unbilled sales or completed returns/exchanges for this vendor and date range.',
          entries: [],
          entryCount: 0,
          totals,
        });
        return;
      }

      setBillPreviewState({
        loading: false,
        error: '',
        entries,
        entryCount: entries.length,
        totals,
      });
    } catch (requestError) {
      setBillPreviewState({
        loading: false,
        error: requestError.message || 'Unable to calculate bill totals.',
        entries: [],
        entryCount: 0,
        totals: null,
      });
    }
  }

  async function confirmGenerateBill() {
    if (
      billSubmitting ||
      billPreviewState.loading ||
      billPreviewState.entryCount === 0 ||
      !billPreviewState.totals
    ) {
      return;
    }

    setBillSubmitting(true);
    setBillFeedback({ type: '', message: '' });
    try {
      const result = await createVendorBill({
        vendor_id: vendorFilterId,
        date_from: dateFrom,
        date_to: dateTo,
      });
      const bill = result?.bill;
      if (
        !bill?.id ||
        String(bill.vendor_id) !== vendorFilterId ||
        bill.status !== 'unpaid' ||
        [
          'gross_sales',
          'admin_commission',
          'return_adjustments',
          'vendor_payable',
        ].some((field) =>
          !Number.isFinite(Number(bill[field])) ||
          Math.round(Number(bill[field]) * 100) !==
            Math.round(billPreviewState.totals[field] * 100)
        )
      ) {
        throw new Error(
          'The generated bill totals differ from the preview. Check Vendor Payouts before trying again.'
        );
      }

      setBillFeedback({
        type: 'success',
        message: `Bill ${String(bill.id).slice(0, 8).toUpperCase()} generated for ${formatInr(bill.vendor_payable)}.`,
      });
      setBillPreviewOpen(false);
      setStatus('');
      setStatuses([]);
      setOffset(0);
      setSection('vendor-payouts');
      setReload((current) => current + 1);
    } catch (requestError) {
      setBillPreviewState((current) => ({
        ...current,
        error:
          requestError.message || 'Unable to generate vendor bill.',
      }));
      setBillFeedback({
        type: 'error',
        message: requestError.message || 'Unable to generate vendor bill.',
      });
    } finally {
      setBillSubmitting(false);
    }
  }

  async function handleBillStatusChange(item, nextStatus) {
    if (!item?.bill_id || billStatusUpdate.billId) return;
    if (
      !window.confirm(
        `Mark bill ${item.payout_id} as ${nextStatus}? This only updates the payment record; it does not transfer money.`
      )
    ) {
      return;
    }

    setBillStatusUpdate({ billId: item.bill_id, error: '' });
    try {
      const result = await updateVendorBillStatus(
        item.bill_id,
        nextStatus
      );
      if (
        !result?.bill ||
        String(result.bill.id) !== String(item.bill_id) ||
        result.bill.status !== nextStatus
      ) {
        throw new Error(
          'The vendor bill status could not be confirmed.'
        );
      }

      setRecordsState((current) =>
        current.requestKey === recordsRequestKey
          ? {
              ...current,
              items: current.items.map((record) =>
                String(record.bill_id) === String(item.bill_id)
                  ? { ...record, status: nextStatus }
                  : record
              ),
            }
          : current
      );
      setBillStatusUpdate({ billId: '', error: '' });
      setReload((current) => current + 1);
    } catch (requestError) {
      setBillStatusUpdate({
        billId: '',
        error:
          requestError.message || 'Unable to update vendor bill status.',
      });
    }
  }

  async function exportFinanceRecords() {
    if (exporting) return;

    setExporting(true);
    setExportError('');

    try {
      let exportItems = filteredItems;

      if (
        section === 'vendor-payouts' ||
        section === 'vendor-ledger'
      ) {
        const recordsSection = section === 'vendor-payouts'
          ? 'vendor-payouts/overview'
          : section;
        const exportParams = {
          ...getSummaryParams(dateFrom, dateTo),
          ...(status ? { status } : {}),
          ...(vendorFilterId
            ? { vendor_id: vendorFilterId }
            : {}),
          ...(section === 'vendor-ledger' && returnFilter !== 'all'
            ? { entry_type: returnFilter }
            : {}),
          ...(section === 'vendor-ledger' && billingStatus
            ? { billing_status: billingStatus }
            : {}),
        };
        const allItems = [];
        let exportOffset = 0;
        let expectedTotal = null;

        do {
          const result = await getFinanceRecords(recordsSection, {
            ...exportParams,
            limit: 100,
            offset: exportOffset,
          });
          const resultTotal = Number(result?.total);

          if (
            !Array.isArray(result?.items) ||
            !Number.isInteger(resultTotal) ||
            resultTotal < 0 ||
            (expectedTotal !== null && resultTotal !== expectedTotal)
          ) {
            throw new Error(
              'The finance records changed or could not be read consistently. Refresh and try again.'
            );
          }

          expectedTotal = resultTotal;
          allItems.push(...result.items);
          exportOffset += result.items.length;

          if (
            result.items.length === 0 &&
            exportOffset < expectedTotal
          ) {
            throw new Error(
              'The finance export did not return all matching records. Refresh and try again.'
            );
          }
        } while (exportOffset < expectedTotal);

        exportItems = allItems;
      }

      const exportColumns = columns.filter(
        (column) =>
          exportIncludeCommission || column !== 'admin_commission'
      );
      if (!exportItems.length || !exportColumns.length) {
        throw new Error('There are no matching records to export.');
      }

      const rawRows = exportItems.map((item) =>
        exportColumns.map((column) => item[column])
      );
      if (section === 'vendor-ledger') {
        rawRows.push(
          exportColumns.map((column) => {
            if (column === 'vendor_name') return 'Total';
            if (column === 'admin_commission') {
              return sumInrField(exportItems, column);
            }
            if (column === 'vendor_payable') {
              return sumInrField(exportItems, column);
            }
            return '';
          })
        );
      }

      const headers = exportColumns.map(formatColumnName);
      const rows = rawRows.map((row) =>
        row.map((value, index) =>
          getExportValue(value, exportColumns[index], exportFormat)
        )
      );
      const fileBase = `aumveda-${section}-${new Date()
        .toISOString()
        .slice(0, 10)}`;

      if (exportFormat === 'excel') {
        const workbookRows = [headers, ...rows];
        const blob = await createExcelBlob(exportColumns, workbookRows);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${fileBase}.xlsx`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else if (exportFormat === 'pdf') {
        const [{ jsPDF }, { default: autoTable }] = await Promise.all([
          import('jspdf'),
          import('jspdf-autotable'),
        ]);
        const pdfDocument = new jsPDF({
          orientation: 'landscape',
          unit: 'mm',
          format: 'a4',
        });
        const reportTitle = section === 'vendor-ledger'
          ? 'Vendor Ledger'
          : 'Vendor Payouts';
        const dateLabel = dateFrom || dateTo
          ? `Date range: ${dateFrom || 'Any'} to ${dateTo || 'Any'}`
          : 'Date range: All dates';

        pdfDocument.setFontSize(15);
        pdfDocument.text(reportTitle, 10, 13);
        pdfDocument.setFontSize(8);
        pdfDocument.text(dateLabel, 10, 20);
        autoTable(pdfDocument, {
          startY: 25,
          head: [headers],
          body: rows,
          margin: { left: 8, right: 8 },
          styles: {
            fontSize: 6.5,
            cellPadding: 2,
            overflow: 'linebreak',
          },
          headStyles: {
            fillColor: [36, 53, 43],
            textColor: [255, 255, 255],
          },
          columnStyles: Object.fromEntries(
            exportColumns.map((column, index) => [
              index,
              {
                halign:
                  inrColumns.has(column) || column === 'quantity'
                    ? 'right'
                    : 'left',
              },
            ])
          ),
        });
        pdfDocument.save(`${fileBase}.pdf`);
      } else {
        throw new Error('Choose PDF or Excel for the export format.');
      }

      setExportDialogOpen(false);
    } catch (requestError) {
      setExportError(
        requestError.message || 'Unable to export finance records.'
      );
    } finally {
      setExporting(false);
    }
  }

  const pageNumber = Math.floor(offset / pageSize) + 1;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="module-page finance-page">
      <style>{`
        .finance-page .finance-filters label {
          display: grid;
          gap: 5px;
          color: var(--muted);
          font-size: 11px;
          font-weight: 650;
        }

        .finance-page .finance-filters input,
        .finance-page .finance-filters select {
          min-width: 0;
          min-height: 38px;
          padding: 0 10px;
          border: 1px solid var(--border);
          border-radius: 9px;
          color: var(--brand-primary);
          background: #fff;
          font: inherit;
          font-size: 12px;
        }

        .finance-page .finance-filters select:focus {
          border-color: var(--brand-secondary);
          outline: 3px solid rgba(46, 105, 80, 0.12);
        }

        .finance-page .finance-payout-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 12px 16px;
          color: var(--muted);
          font-size: 11px;
        }

        .finance-page .finance-ledger-summary {
          display: grid;
          gap: 12px;
          margin: 0 16px 16px;
          padding: 14px;
          border: 1px solid var(--border);
          border-radius: 12px;
          background: #fbfcfa;
        }

        .finance-page .finance-ledger-summary-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }

        .finance-page .finance-ledger-summary-card {
          min-width: 0;
          padding: 11px;
          border: 1px solid var(--border-light);
          border-radius: 9px;
          background: #fff;
        }

        .finance-page .finance-ledger-summary-card span {
          display: block;
          color: var(--muted);
          font-size: 10px;
          font-weight: 650;
        }

        .finance-page .finance-ledger-summary-card strong {
          display: block;
          margin-top: 6px;
          color: var(--brand-primary);
          font-size: 15px;
          overflow-wrap: anywhere;
        }

        .finance-page .finance-ledger-summary-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          color: var(--muted);
          font-size: 11px;
        }

        .finance-page .finance-ledger-summary-feedback {
          margin: 0;
          color: var(--brand-secondary);
          font-size: 12px;
        }

        .finance-page .finance-ledger-summary-feedback[role="alert"],
        .finance-page .finance-bill-status-error {
          color: #984b38;
        }

        .finance-page .finance-bill-status {
          min-height: 32px;
          padding: 0 8px;
          border: 1px solid var(--border);
          border-radius: 8px;
          color: var(--brand-primary);
          background: #fff;
          font: inherit;
          font-size: 11px;
        }

        .finance-page .finance-bill-status-error {
          margin: 0 16px 12px;
          font-size: 12px;
        }

        .finance-page .finance-payout-link {
          padding: 0;
          border: 0;
          color: var(--brand-secondary);
          background: transparent;
          font: inherit;
          font-weight: 700;
          text-decoration: underline;
          cursor: pointer;
        }

        .finance-page .finance-payout-form {
          display: grid;
          gap: 12px;
          margin: 0 16px 16px;
          padding: 14px;
          border: 1px solid var(--border);
          border-radius: 12px;
          background: #fff;
        }

        .finance-page .finance-payout-form h3 {
          margin: 0;
          color: var(--brand-primary);
          font-size: 14px;
        }

        .finance-page .finance-payout-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          align-items: end;
          gap: 12px;
        }

        .finance-page .finance-payout-orders {
          display: grid;
          gap: 8px;
          max-height: 220px;
          overflow: auto;
          padding: 8px;
          border: 1px solid var(--border);
          border-radius: 9px;
          background: #fff;
        }

        .finance-page .finance-payout-selection {
          display: grid;
          gap: 5px;
          color: var(--muted);
          font-size: 11px;
          font-weight: 650;
        }

        .finance-page .finance-payout-order-option {
          display: flex !important;
          grid-template-columns: auto 1fr;
          align-items: flex-start;
          gap: 8px !important;
          padding: 7px;
          border-radius: 7px;
          color: var(--brand-primary) !important;
          cursor: pointer;
        }

        .finance-page .finance-payout-order-option input {
          width: auto;
          min-height: 0;
          margin-top: 2px;
        }

        .finance-page .finance-payout-form label {
          display: grid;
          gap: 5px;
          color: var(--muted);
          font-size: 11px;
          font-weight: 650;
        }

        .finance-page .finance-payout-form input,
        .finance-page .finance-payout-form select {
          width: 100%;
          min-width: 0;
          min-height: 38px;
          padding: 0 10px;
          border: 1px solid var(--border);
          border-radius: 9px;
          color: var(--brand-primary);
          background: #fff;
          font: inherit;
          font-size: 12px;
        }

        .finance-page .finance-payout-balance {
          display: flex;
          align-items: center;
          min-height: 38px;
          color: var(--brand-primary);
          font-size: 14px;
          font-weight: 700;
        }

        .finance-page .finance-payout-note,
        .finance-page .finance-payout-feedback {
          margin: 0;
          color: var(--muted);
          font-size: 11px;
        }

        .finance-page .finance-payout-feedback[role="alert"] {
          color: #9c3d2e;
        }

        .finance-page .finance-payout-submit {
          justify-self: start;
        }

        .finance-page .finance-filters button {
          min-height: 38px;
          padding: 0 12px;
          border: 1px solid var(--border);
          border-radius: 9px;
          color: var(--brand-primary);
          background: #fff;
          font: inherit;
          font-size: 12px;
          font-weight: 650;
        }

        .finance-page .finance-filters button:hover {
          border-color: var(--brand-secondary);
          background: var(--sage-light);
        }

        .finance-page .finance-refresh-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          min-height: 36px;
          padding: 0 12px;
          border: 1px solid var(--border);
          border-radius: 999px;
          color: var(--brand-primary);
          background: #fff;
          font: inherit;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        .finance-page .finance-refresh-button:hover {
          border-color: var(--brand-secondary);
          background: var(--sage-light);
        }

        .finance-page .finance-refresh-button:disabled {
          cursor: wait;
          opacity: 0.6;
        }

        .finance-page .finance-records-error {
          padding: 13px 15px;
          border: 1px solid #e5c1b7;
          border-radius: 10px;
          color: #984b38;
          background: #fff5f1;
          font-size: 12px;
        }

        .finance-page .finance-tabs {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          padding: 16px 16px 0;
        }

        .finance-page .finance-tabs button {
          display: grid;
          align-content: center;
          justify-items: start;
          gap: 5px;
          min-width: 0;
          min-height: 76px;
          padding: 13px 16px;
          border: 1px solid var(--border);
          border-radius: 14px;
          color: var(--brand-primary);
          background: #fff;
          font: inherit;
          text-align: left;
          cursor: pointer;
          transition: border-color 150ms ease, box-shadow 150ms ease,
            background 150ms ease, color 150ms ease;
        }

        .finance-page .finance-tabs button:hover {
          border-color: var(--brand-secondary);
          box-shadow: var(--shadow-xs);
        }

        .finance-page .finance-tabs button > span {
          font-size: 14px;
          font-weight: 750;
        }

        .finance-page .finance-tabs button > small {
          color: var(--muted);
          font-size: 11px;
          font-weight: 500;
        }

        .finance-page .finance-tabs button[aria-selected="true"] {
          border-color: var(--brand-primary);
          color: #fff;
          background: var(--brand-primary);
          box-shadow: 0 5px 14px rgba(27, 62, 46, 0.16);
        }

        .finance-page .finance-tabs button[aria-selected="true"] > small {
          color: rgba(255, 255, 255, 0.78);
        }

        .finance-page .finance-filters {
          display: flex;
          align-items: end;
          flex-wrap: wrap;
          gap: 9px;
          padding: 14px 16px;
          border-bottom: 1px solid var(--border-light);
        }

        .finance-page .finance-filters label {
          flex: 1 1 145px;
        }

        .finance-page .finance-filters .finance-date-filter {
          flex: 1 1 140px;
          min-width: 130px;
        }

        .finance-page .finance-filters .finance-status-filter {
          flex: 0 1 150px;
        }

        .finance-page .finance-tools {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 12px 16px;
          color: var(--muted);
          font-size: 11px;
        }

        .finance-page .finance-tools > div {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .finance-page .finance-export-overlay {
          position: fixed;
          z-index: 1000;
          inset: 0;
          display: grid;
          place-items: center;
          padding: 16px;
          background: rgba(18, 31, 23, 0.48);
        }

        .finance-page .finance-export-dialog {
          display: grid;
          gap: 16px;
          width: min(460px, 100%);
          padding: 22px;
          border: 1px solid var(--border);
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 20px 60px rgba(18, 31, 23, 0.24);
        }

        .finance-page .finance-bill-preview-dialog {
          width: min(1120px, 100%);
          max-height: calc(100vh - 32px);
          overflow-y: auto;
        }

        .finance-page .finance-bill-document-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          padding-bottom: 15px;
          border-bottom: 1px solid var(--border-light);
        }

        .finance-page .finance-bill-brand {
          display: grid;
          gap: 5px;
        }

        .finance-page .finance-bill-brand span {
          color: var(--brand-secondary);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.16em;
        }

        .finance-page .finance-bill-brand h2 {
          margin: 0;
          color: var(--brand-primary);
          font-family: var(--font-display, Georgia, serif);
          font-size: 25px;
        }

        .finance-page .finance-bill-brand p {
          margin: 0;
          color: var(--muted);
          font-size: 11px;
        }

        .finance-page .finance-bill-draft {
          padding: 7px 10px;
          border: 1px solid var(--border);
          border-radius: 999px;
          color: var(--brand-secondary);
          background: var(--sage-light);
          font-size: 10px;
          font-weight: 750;
          letter-spacing: 0.08em;
          white-space: nowrap;
        }

        .finance-page .finance-bill-meta {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 10px;
        }

        .finance-page .finance-bill-meta-item {
          display: grid;
          gap: 5px;
          min-width: 0;
          padding: 11px 12px;
          border: 1px solid var(--border-light);
          border-radius: 9px;
          background: #fbfcfa;
        }

        .finance-page .finance-bill-meta-item span {
          color: var(--muted);
          font-size: 10px;
          font-weight: 650;
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }

        .finance-page .finance-bill-meta-item strong {
          color: var(--brand-primary);
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .finance-page .finance-bill-lines {
          max-height: 38vh;
          overflow: auto;
          border: 1px solid var(--border-light);
          border-radius: 10px;
        }

        .finance-page .finance-bill-lines table {
          width: 100%;
          min-width: 920px;
          border-collapse: collapse;
          color: var(--brand-primary);
          font-size: 11px;
          text-align: left;
        }

        .finance-page .finance-bill-lines th,
        .finance-page .finance-bill-lines td {
          padding: 9px 10px;
          border-bottom: 1px solid var(--border-light);
          vertical-align: top;
        }

        .finance-page .finance-bill-lines th {
          position: sticky;
          top: 0;
          z-index: 1;
          color: var(--brand-primary);
          background: var(--sage-light);
          font-size: 10px;
          white-space: nowrap;
        }

        .finance-page .finance-bill-lines td {
          background: #fff;
        }

        .finance-page .finance-bill-lines .finance-bill-numeric {
          text-align: right;
          white-space: nowrap;
        }

        .finance-page .finance-bill-summary-wrapper {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 20px;
        }

        .finance-page .finance-bill-totals {
          display: grid;
          gap: 9px;
          width: min(390px, 100%);
          margin-left: auto;
        }

        .finance-page .finance-bill-totals-row {
          display: flex;
          justify-content: space-between;
          gap: 14px;
          color: var(--muted);
          font-size: 12px;
        }

        .finance-page .finance-bill-totals-row strong {
          color: var(--brand-primary);
          font-variant-numeric: tabular-nums;
          text-align: right;
          white-space: nowrap;
        }

        .finance-page .finance-bill-totals-final {
          margin-top: 2px;
          padding: 12px 0 0;
          border-top: 2px solid var(--brand-primary);
          color: var(--brand-primary);
          font-size: 14px;
          font-weight: 750;
        }

        .finance-page .finance-bill-totals-final strong {
          font-size: 18px;
        }

        .finance-page .finance-export-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }

        .finance-page .finance-export-header h2 {
          margin: 0;
          color: var(--brand-primary);
          font-size: 18px;
        }

        .finance-page .finance-export-header p {
          margin: 5px 0 0;
          color: var(--muted);
          font-size: 12px;
        }

        .finance-page .finance-export-dialog fieldset {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
          margin: 0;
          padding: 12px;
          border: 1px solid var(--border-light);
          border-radius: 11px;
        }

        .finance-page .finance-export-dialog legend {
          padding: 0 5px;
          color: var(--brand-primary);
          font-size: 12px;
          font-weight: 700;
        }

        .finance-page .finance-export-choice {
          display: flex !important;
          align-items: center;
          gap: 8px !important;
          min-width: 0;
          padding: 10px;
          border: 1px solid var(--border-light);
          border-radius: 9px;
          color: var(--brand-primary) !important;
          background: #fff;
          cursor: pointer;
        }

        .finance-page .finance-export-choice input {
          width: 15px;
          min-height: 15px;
          margin: 0;
          accent-color: var(--brand-secondary);
        }

        .finance-page .finance-export-actions {
          display: flex;
          justify-content: flex-end;
          gap: 9px;
        }

        .finance-page .finance-export-error {
          margin: 0;
          color: #984b38;
          font-size: 12px;
        }

        .finance-page .finance-bill-preview-note {
          margin: 0;
          color: var(--muted);
          font-size: 11px;
          line-height: 1.5;
        }

        .finance-page .finance-empty {
          padding: 36px 16px;
          color: var(--muted);
          text-align: center;
          font-size: 12px;
        }

        .finance-page .finance-ledger-total-row th,
        .finance-page .finance-ledger-total-row td {
          padding: 12px 10px;
          border-top: 2px solid var(--border);
          color: var(--brand-primary);
          background: var(--sage-light);
          font-weight: 750;
          white-space: nowrap;
        }

        .finance-page .finance-ledger-total-row th {
          text-align: right;
        }

        .finance-page .finance-records-error {
          margin: 16px;
        }

        .finance-page .finance-pagination {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 9px;
          padding: 12px 16px;
          border-top: 1px solid var(--border-light);
        }

        .finance-page .finance-pagination span {
          color: var(--muted);
          font-size: 11px;
        }

        .finance-page .finance-pagination button {
          min-height: 34px;
          padding: 0 10px;
          border: 1px solid var(--border);
          border-radius: 8px;
          color: var(--brand-primary);
          background: #fff;
          font: inherit;
          font-size: 11px;
          font-weight: 650;
        }

        .finance-page .finance-pagination button:disabled {
          opacity: 0.5;
        }

        @media (max-width: 1050px) {
          .finance-page .finance-ledger-summary-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 650px) {
          .finance-page .finance-filters {
            align-items: stretch;
          }

          .finance-page .finance-filters label {
            flex: 1 1 100%;
          }

          .finance-page .finance-filters .finance-date-filter {
            flex-basis: 100%;
          }

          .finance-page .finance-tabs button {
            min-height: 70px;
            padding: 11px 12px;
          }

          .finance-page .finance-bill-meta {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .finance-page .finance-bill-summary-wrapper {
            align-items: stretch;
            flex-direction: column;
          }

          .finance-page .finance-bill-totals {
            width: 100%;
          }

          .finance-page .finance-tools {
            align-items: flex-start;
            flex-direction: column;
          }

          .finance-page .finance-payout-actions {
            align-items: flex-start;
            flex-direction: column;
          }
        }

      `}</style>

      <AyurvedicHeroBanner
        eyebrow="AUMVEDA REVENUE & TRANSACTIONS"
        title="Finance Overview"
        description="Review vendor sales, completed returns and exchanges, admin commission, and payable bills from live finance records."
        badgeText="Live financial data"
        doodle="leaf"
      >
        <button
          type="button"
          className="finance-refresh-button"
          onClick={() => setReload((current) => current + 1)}
          disabled={recordsLoading}
          aria-label="Refresh finance records"
        >
          <RefreshCw size={13} />
          Refresh
        </button>
      </AyurvedicHeroBanner>

      <div className="module-card">
        <div className="finance-tabs" role="tablist" aria-label="Finance records">
          {sections.map(([value, label, description]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={section === value}
              onClick={() => {
                setSection(value);
                setStatus('');
                setStatuses([]);
                setOffset(0);
                if (value !== 'vendor-payouts') {
                  closePayoutForm();
                }
              }}
            >
              <span>{label}</span>
              <small>{description}</small>
            </button>
          ))}
        </div>

        {section === 'vendor-payouts' && (
          <div className="finance-payout-actions">
            <span>
              Generated bills show the payable after commission and return adjustments.
              Update a bill’s paid status here, or open a row for its order details.
            </span>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                if (payoutFormOpen) {
                  closePayoutForm();
                } else {
                  setPayoutFormOpen(true);
                  setPayoutVendorState({
                    queryKey: '',
                    items: [],
                    error: '',
                  });
                  setPayoutSubmitError('');
                  setPayoutSubmitMessage('');
                }
              }}
            >
              {payoutFormOpen
                ? 'Cancel'
                : 'Record completed payout'}
            </button>
          </div>
        )}

        {section === 'vendor-payouts' &&
          billFeedback.type === 'success' && (
            <p className="finance-payout-actions" role="status">
              {billFeedback.message}
            </p>
        )}

        {section === 'vendor-payouts' && payoutFormOpen && (
          <form
            className="finance-payout-form"
            onSubmit={handleRecordPayout}
          >
            <h3>Record completed vendor transfer</h3>
            <div className="finance-payout-grid">
              <label>
                Find vendor
                <input
                  type="search"
                  value={payoutVendorSearch}
                  onChange={(event) => {
                    setPayoutVendorSearch(event.target.value);
                    setPayoutVendorId('');
                    setPayoutOrderItemIds([]);
                    setPayoutBalanceState({
                      vendorId: '',
                      data: null,
                      error: '',
                    });
                    setPayoutSubmitError('');
                    setPayoutSubmitMessage('');
                  }}
                  placeholder="Business or legal name"
                />
              </label>

              <label>
                Vendor
                <select
                  value={payoutVendorId}
                  onChange={(event) => {
                    setPayoutVendorId(event.target.value);
                    setPayoutOrderItemIds([]);
                    setPayoutBalanceState({
                      vendorId: '',
                      data: null,
                      error: '',
                    });
                    setPayoutSubmitError('');
                    setPayoutSubmitMessage('');
                  }}
                  disabled={
                    payoutVendorLoading ||
                    Boolean(payoutVendorError)
                  }
                  required
                >
                  <option value="">
                    {payoutVendorLoading
                      ? 'Searching vendors…'
                      : 'Select a vendor'}
                  </option>
                  {payoutVendorOptions.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>
                      {vendor.business_name ||
                        vendor.legal_name ||
                        vendor.id}
                    </option>
                  ))}
                </select>
                {payoutVendorError && (
                  <small className="finance-payout-feedback" role="alert">
                    {payoutVendorError}
                  </small>
                )}
                {!payoutVendorLoading &&
                  !payoutVendorError &&
                  payoutVendorOptions.length === 0 && (
                    <small className="finance-payout-note">
                      No matching vendors. Try another search.
                    </small>
                  )}
              </label>

              <label>
                Confirmed unpaid balance
                <span className="finance-payout-balance">
                  {payoutBalanceLoading
                    ? 'Loading…'
                    : payoutBalanceError
                      ? 'Unavailable'
                      : payoutBalance
                        ? formatInr(payoutBalance.available_amount)
                        : 'Select a vendor'}
                </span>
                {payoutBalanceError && (
                  <small className="finance-payout-feedback" role="alert">
                    {payoutBalanceError}
                  </small>
                )}
              </label>

              <div className="finance-payout-selection">
                <span>Select unpaid order items</span>
                <span className="finance-payout-orders">
                  {payoutBalanceLoading
                    ? 'Loading eligible orders…'
                    : payoutBalanceError
                      ? 'Eligible orders unavailable'
                      : payoutBalance?.eligible_items?.length
                        ? payoutBalance.eligible_items.map((item) => {
                            const itemId = String(item.id);
                            return (
                              <label
                                className="finance-payout-order-option"
                                key={itemId}
                              >
                                <input
                                  type="checkbox"
                                  checked={payoutOrderItemIds.includes(itemId)}
                                  onChange={(event) => {
                                    setPayoutOrderItemIds((current) =>
                                      event.target.checked
                                        ? [...current, itemId]
                                        : current.filter(
                                            (selectedId) =>
                                              selectedId !== itemId
                                          )
                                    );
                                    setPayoutSubmitError('');
                                  }}
                                />
                                <span>
                                  {item.order_number || item.order_id} ·{' '}
                                  {item.product_name || 'Order item'} ·{' '}
                                  {formatInr(item.vendor_payable)}
                                </span>
                              </label>
                            );
                          })
                        : 'No unpaid order items are eligible for payout.'}
                </span>
              </div>

              <label>
                Selected payable (INR)
                <span className="finance-payout-balance">
                  {formatInr(payoutAmount)}
                </span>
              </label>

              <label>
                Bank / UPI transfer reference
                <input
                  type="text"
                  value={payoutReference}
                  onChange={(event) => {
                    setPayoutReference(event.target.value);
                    setPayoutSubmitError('');
                  }}
                  maxLength={255}
                  placeholder="Actual transfer reference"
                  disabled={payoutSubmitting}
                  required
                />
              </label>
            </div>

            <p className="finance-payout-note">
              This records a completed external transfer; it does not send money.
              Available balance excludes pending, processing, and paid payouts.
            </p>

            {payoutSubmitError && (
              <p className="finance-payout-feedback" role="alert">
                {payoutSubmitError}
              </p>
            )}
            {payoutSubmitMessage && (
              <p className="finance-payout-feedback" role="status">
                {payoutSubmitMessage}
              </p>
            )}

            <button
              type="submit"
              className="primary-button finance-payout-submit"
              disabled={
                payoutSubmitting ||
                !payoutVendorId ||
                payoutBalanceLoading ||
                Boolean(payoutBalanceError) ||
                !payoutBalance ||
                payoutBalance.available_amount <= 0 ||
                payoutOrderItemIds.length === 0 ||
                payoutAmountCents > Math.round(
                  payoutBalance.available_amount * 100
                )
              }
            >
              {payoutSubmitting
                ? 'Saving payout…'
                : 'Save payout record'}
            </button>
          </form>
        )}

        <div className="finance-filters">
          <CalendarDatePicker
            className="finance-date-filter"
            label="From"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(value) => {
              setDateFrom(value);
              resetPage();
            }}
          />

          <CalendarDatePicker
            className="finance-date-filter"
            label="To"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(value) => {
              setDateTo(value);
              resetPage();
            }}
          />

          {section !== 'vendor-ledger' && (
              <label>
                Status
                <select
                  className="finance-status-filter"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    resetPage();
                  }}
                  aria-label="Filter finance records by status"
                >
                  <option value="">All statuses</option>
                  {statuses.map((value) => (
                    <option key={value} value={value}>
                      {formatColumnName(value)}
                    </option>
                  ))}
                </select>
              </label>
          )}

          {section === 'vendor-payouts' ||
          section === 'vendor-ledger' ? (
            <label>
              Filter all records by vendor
              <select
                value={vendorFilterId}
                onChange={(event) => {
                  setVendorFilterId(event.target.value);
                  resetPage();
                }}
                disabled={
                  vendorOptionsState.loading ||
                  Boolean(vendorOptionsState.error)
                }
                aria-label="Filter finance records by vendor"
              >
                <option value="">
                  {vendorOptionsState.loading
                    ? 'Loading vendors…'
                    : 'All vendors'}
                </option>
                {vendorOptionsState.items.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
              {vendorOptionsState.error && (
                <small className="finance-payout-feedback" role="alert">
                  {vendorOptionsState.error}
                </small>
              )}
            </label>
          ) : (
            <label>
              Vendor on this page
              <input
                type="search"
                value={vendorSearch}
                onChange={(event) => {
                  setVendorSearch(event.target.value);
                  resetPage();
                }}
                placeholder="Vendor name or ID"
              />
            </label>
          )}

          {section === 'vendor-ledger' && (
            <>
              <label>
                Return / refund filter
                <select
                  value={returnFilter}
                  onChange={(event) => {
                    setReturnFilter(event.target.value);
                    resetPage();
                  }}
                  aria-label="Filter vendor ledger entry type"
                >
                  <option value="all">All sales and adjustments</option>
                  <option value="sales">Sales</option>
                  <option value="returns">Returns / refunds</option>
                  <option value="exchanges">Exchanges</option>
                </select>
              </label>

              <label>
                Bill status
                <select
                  value={billingStatus}
                  onChange={(event) => {
                    setBillingStatus(event.target.value);
                    resetPage();
                  }}
                  aria-label="Filter vendor ledger by bill status"
                >
                  <option value="">All bill statuses</option>
                  <option value="billed">Billed</option>
                  <option value="unbilled">Unbilled</option>
                  <option value="paid">Paid out</option>
                </select>
              </label>
            </>
          )}

          {section !== 'vendor-payouts' &&
            section !== 'vendor-ledger' && (
            <>
              <label>
                Order / reference on this page
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(event) => setOrderSearch(event.target.value)}
                  placeholder="Order or reference"
                />
              </label>

              <label>
                Search current page
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search records"
                />
              </label>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setStatus('');
              setVendorSearch('');
              setVendorFilterId('');
              setOrderSearch('');
              setSearch('');
              setDateFrom('');
              setDateTo('');
              setReturnFilter('all');
              setBillingStatus('');
              setExportError('');
              resetPage();
            }}
          >
            Clear filters
          </button>
        </div>

        {section === 'vendor-ledger' && (
          <div className="finance-ledger-summary">
            <div className="finance-ledger-summary-grid">
              {[
                ['Gross sales', ledgerTotals?.gross_sales],
                ['Admin commission', ledgerTotals?.admin_commission],
                ['Return adjustments', ledgerTotals?.return_adjustments],
                ['Final vendor payable', ledgerTotals?.vendor_payable],
              ].map(([label, amount]) => (
                <article
                  className="finance-ledger-summary-card"
                  key={label}
                >
                  <span>{label}</span>
                  <strong>
                    {recordsLoading || invalidDateRange
                      ? '—'
                      : formatInr(amount)}
                  </strong>
                </article>
              ))}
            </div>

            <div className="finance-ledger-summary-actions">
              <span>
                Only completed returns reduce payable by the vendor’s share;
                exchanges are listed without a deduction. The date range uses
                order-item dates for sales and request dates for returns and
                exchanges. Bill generation includes all entry types for the
                selected vendor and dates.
              </span>
              <button
                type="button"
                className="primary-button"
                onClick={handleGenerateBill}
                disabled={
                  billSubmitting ||
                  recordsLoading ||
                  invalidDateRange ||
                  !vendorFilterId ||
                  !dateFrom ||
                  !dateTo
                }
              >
                {billSubmitting ? 'Generating bill…' : 'Generate bill'}
              </button>
            </div>

            {billFeedback.message && section === 'vendor-ledger' && (
              <p
                className="finance-ledger-summary-feedback"
                role={billFeedback.type === 'error' ? 'alert' : 'status'}
              >
                {billFeedback.message}
              </p>
            )}
          </div>
        )}

        {billStatusUpdate.error && section === 'vendor-payouts' && (
          <p className="finance-bill-status-error" role="alert">
            {billStatusUpdate.error}
          </p>
        )}

        {invalidDateRange ? (
          <div className="finance-records-error" role="alert">
            The start date must be on or before the end date.
          </div>
        ) : recordsError ? (
          <div className="finance-records-error" role="alert">
            {recordsError}
          </div>
        ) : recordsLoading ? (
          <div className="loading-state">Loading finance records…</div>
        ) : items.length === 0 ? (
          <div className="finance-empty">
            No records were returned for this section and date range.
          </div>
        ) : (
          <>
            <div className="finance-tools">
              <span>
                {section === 'vendor-ledger'
                  ? `Showing ${filteredItems.length} of ${total.toLocaleString('en-IN')} records`
                  : `Showing ${filteredItems.length} of ${items.length} records on this page · ${total.toLocaleString('en-IN')} total`}
              </span>

              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setExportError('');
                  setExportDialogOpen(true);
                }}
                disabled={
                  exporting ||
                  recordsLoading ||
                  (section === 'vendor-payouts'
                    ? total === 0
                    : !filteredItems.length || !columns.length)
                }
                title={
                  section === 'vendor-payouts'
                    ? 'Choose PDF or Excel and whether to include commission'
                    : section === 'vendor-ledger'
                      ? 'Choose PDF or Excel and whether to include commission'
                      : 'Export filtered records from the current page'
                }
              >
                <Download size={14} />
                {exporting
                  ? 'Preparing export…'
                  : 'Export'}
              </button>
            </div>

            {filteredItems.length === 0 ? (
              <div className="finance-empty">
                {section === 'vendor-ledger'
                  ? 'No records match the selected filters.'
                  : 'No records on this page match the selected filters.'}
              </div>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      {columns.map((column) => (
                        <th key={column}>{formatColumnName(column)}</th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filteredItems.map((item, index) => (
                      <tr key={item.id ?? `${section}-${offset + index}`}>
                        {columns.map((column) => (
                          <td key={column}>
                            {section === 'vendor-payouts' &&
                            column === 'payout_id' ? (
                              <button
                                type="button"
                                className="finance-payout-link"
                                onClick={() =>
                                  navigate(
                                    `/admin/finance/payouts/${encodeURIComponent(
                                      item.id
                                    )}`,
                                    { state: { financeSection: section } }
                                  )
                                }
                              >
                                {item[column]}
                              </button>
                            ) : column === 'settlement_period' ? (
                              formatSettlementPeriod(item)
                            ) : (
                              section === 'vendor-payouts' &&
                              column === 'status' &&
                              item.record_type === 'bill'
                            ) ? (
                              <select
                                className="finance-bill-status"
                                value={item.status}
                                aria-label={`Payment status for ${item.payout_id}`}
                                disabled={
                                  billStatusUpdate.billId === item.bill_id
                                }
                                onChange={(event) =>
                                  handleBillStatusChange(
                                    item,
                                    event.target.value
                                  )
                                }
                              >
                                <option value="unpaid">Unpaid</option>
                                <option value="paid">Paid</option>
                              </select>
                            ) : (
                              formatValue(item[column], column)
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {section === 'vendor-ledger' && (
                    <tfoot>
                      <tr className="finance-ledger-total-row">
                        <th scope="row" colSpan={9}>Total</th>
                        <td>{formatInr(ledgerTotals?.admin_commission)}</td>
                        <td>{formatInr(ledgerTotals?.vendor_payable)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}

            {section === 'vendor-payouts' && (
              <div className="finance-pagination">
                <button
                  type="button"
                  disabled={offset === 0 || recordsLoading}
                  onClick={() =>
                    setOffset((current) => Math.max(0, current - pageSize))
                  }
                >
                  Previous
                </button>
                <span>
                  Page {pageNumber} of {pageCount}
                </span>
                <button
                  type="button"
                  disabled={offset + pageSize >= total || recordsLoading}
                  onClick={() => setOffset((current) => current + pageSize)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {billPreviewOpen && (
        <div
          className="finance-export-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget && !billSubmitting) {
              setBillPreviewOpen(false);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !billSubmitting) {
              setBillPreviewOpen(false);
            }
          }}
        >
          <section
            className="finance-export-dialog finance-bill-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="finance-bill-preview-title"
          >
            <header className="finance-bill-document-header">
              <div className="finance-bill-brand">
                <span>AUMVEDA · VENDOR SETTLEMENT</span>
                <h2 id="finance-bill-preview-title">Vendor bill preview</h2>
                <p>Draft statement for review before bill generation.</p>
              </div>
              <span className="finance-bill-draft">DRAFT PREVIEW</span>
            </header>

            {billPreviewState.loading ? (
              <div className="loading-state">
                Calculating all unbilled sales and adjustments…
              </div>
            ) : billPreviewState.totals && (
              <>
                <div className="finance-bill-meta">
                  <div className="finance-bill-meta-item">
                    <span>Vendor</span>
                    <strong>
                      {vendorOptionsState.items.find(
                        (vendor) => vendor.id === vendorFilterId
                      )?.name || vendorFilterId}
                    </strong>
                  </div>
                  <div className="finance-bill-meta-item">
                    <span>Vendor ID</span>
                    <strong>{vendorFilterId}</strong>
                  </div>
                  <div className="finance-bill-meta-item">
                    <span>Bill period</span>
                    <strong>{dateFrom} to {dateTo}</strong>
                  </div>
                  <div className="finance-bill-meta-item">
                    <span>Preview date</span>
                    <strong>
                      {new Date().toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </strong>
                  </div>
                  <div className="finance-bill-meta-item">
                    <span>Bill number</span>
                    <strong>Assigned on generation</strong>
                  </div>
                </div>

                {billPreviewState.entries.length > 0 && (
                  <>
                    <div className="finance-bill-lines">
                      <table>
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Order ID</th>
                            <th>Entry</th>
                            <th>Product</th>
                            <th className="finance-bill-numeric">Qty</th>
                            <th className="finance-bill-numeric">Gross sales</th>
                            <th className="finance-bill-numeric">Commission</th>
                            <th className="finance-bill-numeric">Adjustment</th>
                            <th className="finance-bill-numeric">Vendor payable</th>
                          </tr>
                        </thead>
                        <tbody>
                          {billPreviewState.entries.map((entry, index) => (
                            <tr key={entry.id || `${entry.source_type}-${index}`}>
                              <td>{formatValue(entry.created_at, 'created_at')}</td>
                              <td>{entry.order_number || entry.order_id || '—'}</td>
                              <td>{formatValue(entry.entry_type, 'entry_type')}</td>
                              <td>{entry.product_name || '—'}</td>
                              <td className="finance-bill-numeric">
                                {entry.quantity ?? '—'}
                              </td>
                              <td className="finance-bill-numeric">
                                {formatInr(entry.gross_sales)}
                              </td>
                              <td className="finance-bill-numeric">
                                {formatInr(entry.admin_commission)}
                              </td>
                              <td className="finance-bill-numeric">
                                {formatInr(entry.adjustment_amount)}
                              </td>
                              <td className="finance-bill-numeric">
                                {formatInr(entry.vendor_payable)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="finance-bill-summary-wrapper">
                      <div>
                        <p className="finance-bill-preview-note">
                          Gross sales includes the full sale amount for eligible,
                          unbilled items, including items with a completed return
                          or refund in this period. Completed returns deduct the
                          vendor-payable share; exchanges do not reduce payable.
                          Previously billed or paid sales are excluded to avoid
                          billing twice.
                        </p>
                        <p className="finance-bill-preview-note">
                          {billPreviewState.entryCount.toLocaleString('en-IN')}{' '}
                          billable sales, returns, and exchanges.
                        </p>
                      </div>
                      <div className="finance-bill-totals">
                        <div className="finance-bill-totals-row">
                          <span>Gross sales</span>
                          <strong>{formatInr(billPreviewState.totals.gross_sales)}</strong>
                        </div>
                        <div className="finance-bill-totals-row">
                          <span>Less: Admin commission</span>
                          <strong>{formatInr(billPreviewState.totals.admin_commission)}</strong>
                        </div>
                        <div className="finance-bill-totals-row">
                          <span>Less: Return / refund adjustments</span>
                          <strong>{formatInr(billPreviewState.totals.return_adjustments)}</strong>
                        </div>
                        <div className="finance-bill-totals-row finance-bill-totals-final">
                          <span>Final vendor payable</span>
                          <strong>{formatInr(billPreviewState.totals.vendor_payable)}</strong>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            {billPreviewState.error && (
              <p className="finance-export-error" role="alert">
                {billPreviewState.error}
              </p>
            )}

            <div className="finance-export-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={billSubmitting}
                onClick={() => setBillPreviewOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={
                  billPreviewState.loading ||
                  billSubmitting ||
                  Boolean(billPreviewState.error) ||
                  billPreviewState.entryCount === 0
                }
                onClick={confirmGenerateBill}
              >
                {billSubmitting ? 'Generating bill…' : 'Confirm and generate bill'}
              </button>
            </div>
          </section>
        </div>
      )}

      {exportDialogOpen && (
        <div
          className="finance-export-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget && !exporting) {
              setExportDialogOpen(false);
              setExportError('');
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !exporting) {
              setExportDialogOpen(false);
              setExportError('');
            }
          }}
        >
          <section
            className="finance-export-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="finance-export-title"
          >
            <div className="finance-export-header">
              <div>
                <h2 id="finance-export-title">Export finance records</h2>
                <p>Choose the commission details and file format.</p>
              </div>
            </div>

            <fieldset>
              <legend>Commission</legend>
              <label className="finance-export-choice">
                <input
                  type="radio"
                  name="export-commission"
                  checked={exportIncludeCommission}
                  onChange={() => setExportIncludeCommission(true)}
                />
                With commission
              </label>
              <label className="finance-export-choice">
                <input
                  type="radio"
                  name="export-commission"
                  checked={!exportIncludeCommission}
                  onChange={() => setExportIncludeCommission(false)}
                />
                Without commission
              </label>
            </fieldset>

            <fieldset>
              <legend>File format</legend>
              <label className="finance-export-choice">
                <input
                  type="radio"
                  name="export-format"
                  value="pdf"
                  checked={exportFormat === 'pdf'}
                  onChange={() => setExportFormat('pdf')}
                />
                PDF
              </label>
              <label className="finance-export-choice">
                <input
                  type="radio"
                  name="export-format"
                  value="excel"
                  checked={exportFormat === 'excel'}
                  onChange={() => setExportFormat('excel')}
                />
                Excel (.xlsx)
              </label>
            </fieldset>

            {exportError && (
              <p className="finance-export-error" role="alert">
                {exportError}
              </p>
            )}

            <div className="finance-export-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={exporting}
                onClick={() => {
                  setExportDialogOpen(false);
                  setExportError('');
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={exporting}
                onClick={exportFinanceRecords}
              >
                {exporting ? 'Preparing…' : 'Export file'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
