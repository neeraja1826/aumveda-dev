import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ClipboardList,
  Coins,
  Download,
  FileText,
  Info,
  Percent,
  RefreshCw,
  ShoppingCart,
  Wallet,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  createVendorBill,
  createVendorPayout,
  getResource,
  getFinanceRecords,
  getVendorPayoutEligibility,
  sendVendorBillToVendor,
  updateVendorBillStatus,
} from '../services/adminService.js';
import CalendarDatePicker from '../components/CalendarDatePicker.jsx';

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
  'send_to_vendor',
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
    send_to_vendor: 'Send to Vendor',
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
  const [sendBillDialog, setSendBillDialog] = useState({
    open: false,
    bill: null,
    vendorName: '',
    sending: false,
    error: '',
  });
  const [sendingBillId, setSendingBillId] = useState('');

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
  const sectionTotals = recordsStateIsCurrent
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
      limit:
        section === 'vendor-ledger' || section === 'vendor-payouts'
          ? 100
          : pageSize,
      offset:
        section === 'vendor-ledger' || section === 'vendor-payouts'
          ? 0
          : offset,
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
        if (
          section === 'vendor-ledger' ||
          section === 'vendor-payouts'
        ) {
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
                'The finance records changed or could not be read consistently. Refresh and try again.'
              );
            }
            if (nextResult.items.length === 0) {
              throw new Error(
                'The finance records did not all load. Refresh and try again.'
              );
            }

            resultItems.push(...nextResult.items);
          }
        }
        if (!active) return;

        let resultTotals = null;
        if (section === 'vendor-ledger' || section === 'vendor-payouts') {
          resultTotals = result.totals;
          if (section === 'vendor-ledger') {
            if (
              !resultTotals ||
              ['gross_sales', 'admin_commission', 'return_adjustments', 'vendor_payable']
                .some((field) => !Number.isFinite(Number(resultTotals[field])))
            ) {
              throw new Error('The vendor ledger totals are invalid.');
            }
          } else if (
            resultTotals &&
            ['gross_sales', 'admin_commission', 'return_adjustments', 'net_payout']
              .some((field) => !Number.isFinite(Number(resultTotals[field])))
          ) {
            throw new Error('The vendor payout totals are invalid.');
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

      const generatedVendorName =
        vendorOptionsState.items.find(
          (vendor) => vendor.id === vendorFilterId
        )?.name || vendorFilterId;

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
      setSendBillDialog({
        open: true,
        bill,
        vendorName: generatedVendorName,
        sending: false,
        error: '',
      });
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

  async function handleSendBillToVendor(billId, fromDialog = false) {
    if (!billId || sendingBillId || sendBillDialog.sending) return;

    if (fromDialog) {
      setSendBillDialog((current) => ({
        ...current,
        sending: true,
        error: '',
      }));
    } else {
      setSendingBillId(String(billId));
      setBillStatusUpdate((current) => ({ ...current, error: '' }));
    }

    try {
      const result = await sendVendorBillToVendor(billId);
      const updatedBill = result?.bill;
      if (!updatedBill?.sent_to_vendor) {
        throw new Error('The vendor bill could not be confirmed as sent.');
      }

      setRecordsState((current) =>
        current.requestKey === recordsRequestKey
          ? {
              ...current,
              items: current.items.map((record) =>
                String(record.bill_id) === String(billId)
                  ? {
                      ...record,
                      sent_to_vendor: true,
                      sent_at: updatedBill.sent_at || new Date().toISOString(),
                    }
                  : record
              ),
            }
          : current
      );
      setBillFeedback({
        type: 'success',
        message: `Bill ${String(billId).slice(0, 8).toUpperCase()} sent to vendor.`,
      });
      if (fromDialog) {
        setSendBillDialog({
          open: false,
          bill: null,
          vendorName: '',
          sending: false,
          error: '',
        });
      }
      setReload((current) => current + 1);
    } catch (requestError) {
      const errorMessage =
        requestError.message || 'Unable to send bill to vendor.';
      if (fromDialog) {
        setSendBillDialog((current) => ({
          ...current,
          sending: false,
          error: errorMessage,
        }));
      } else {
        setBillStatusUpdate({
          billId: '',
          error: errorMessage,
        });
      }
    } finally {
      if (!fromDialog) {
        setSendingBillId('');
      }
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
          column !== 'send_to_vendor' &&
          (exportIncludeCommission || column !== 'admin_commission')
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

        .finance-page .finance-payout-guidance {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0 16px 10px;
          padding: 10px 12px;
          border: 1px solid #e0e9dd;
          border-radius: 10px;
          color: #405447;
          background: #f7faf5;
          font-size: 11px;
          line-height: 1.45;
        }

        .finance-page .finance-payout-guidance svg {
          flex: 0 0 auto;
          color: #2d7548;
        }

        .finance-page .finance-record-payout-button {
          flex: 0 0 auto;
          min-height: 38px;
          white-space: nowrap;
        }

        .finance-page .finance-ledger-summary {
          display: grid;
          gap: 10px;
          margin: 0 16px 16px;
          padding: 12px 14px;
          border: 1px solid var(--border);
          border-radius: 12px;
          background: #fbfcfa;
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

        .finance-page .finance-payout-status {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 5px 10px;
          border: 1px solid transparent;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 650;
          line-height: 1.2;
          white-space: nowrap;
        }

        .finance-page .finance-payout-status-paid {
          border-color: #cfe5d4;
          color: #17653b;
          background-color: #e8f5ed;
        }

        .finance-page .finance-payout-status-unpaid {
          border-color: #f0cccc;
          color: #b42318;
          background-color: #fff0f0;
        }

        .finance-page .data-table select.finance-bill-status {
          appearance: none;
          -webkit-appearance: none;
          display: inline-block;
          width: auto;
          min-width: 82px;
          min-height: 28px;
          height: 28px;
          padding: 4px 24px 4px 11px;
          border-radius: 999px;
          font: inherit;
          font-size: 11px;
          font-weight: 650;
          line-height: 18px;
          cursor: pointer;
          background-repeat: no-repeat;
          background-position: right 8px center;
          background-size: 10px;
        }

        .finance-page .data-table select.finance-bill-status.finance-payout-status-paid {
          background-color: #e8f5ed;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2317653b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
        }

        .finance-page .data-table select.finance-bill-status.finance-payout-status-unpaid {
          background-color: #fff0f0;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23b42318' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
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

        .finance-page .finance-hero {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          min-height: 154px;
          margin-bottom: 16px;
          padding: 24px 30px;
          overflow: hidden;
          border: 1px solid #d5e4d7;
          border-radius: 18px;
          color: #fff;
          background:
            radial-gradient(circle at 82% 45%, rgba(196, 226, 164, 0.24), transparent 28%),
            linear-gradient(110deg, #163f2e 0%, #246244 55%, #3b8054 100%);
          box-shadow: 0 8px 22px rgba(27, 62, 46, 0.1);
        }

        .finance-page .finance-hero-copy {
          position: relative;
          z-index: 1;
          max-width: 650px;
        }

        .finance-page .finance-hero-eyebrow {
          margin: 0 0 8px;
          color: #d3e6c6;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: 0.15em;
        }

        .finance-page .finance-hero h1 {
          margin: 0 0 7px;
          color: #fff;
          font-size: clamp(24px, 3vw, 32px);
          line-height: 1.15;
        }

        .finance-page .finance-hero p {
          max-width: 610px;
          margin: 0;
          color: rgba(255, 255, 255, 0.82);
          font-size: 12px;
          line-height: 1.6;
        }

        .finance-page .finance-hero-tools {
          position: relative;
          z-index: 1;
          display: grid;
          justify-items: end;
          gap: 14px;
          min-width: 150px;
        }

        .finance-page .finance-hero-live {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7px 10px;
          border: 1px solid rgba(255, 255, 255, 0.26);
          border-radius: 999px;
          color: #f4f8ef;
          background: rgba(255, 255, 255, 0.1);
          font-size: 10px;
          font-weight: 650;
          white-space: nowrap;
        }

        .finance-page .finance-hero-live::before {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #b7df86;
          content: '';
        }

        .finance-page .finance-refresh-button {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 8px 12px;
          border: 1px solid rgba(255, 255, 255, 0.34);
          border-radius: 9px;
          color: #fff;
          background: rgba(12, 40, 27, 0.2);
          font: inherit;
          font-size: 11px;
          font-weight: 650;
          cursor: pointer;
        }

        .finance-page .finance-refresh-button:hover {
          background: rgba(12, 40, 27, 0.38);
        }

        .finance-page .finance-tabs {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          padding: 16px 16px 0;
        }

        .finance-page .finance-tabs button {
          display: flex;
          align-items: center;
          gap: 13px;
          min-width: 0;
          min-height: 68px;
          padding: 11px 15px;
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

        .finance-page .finance-tab-icon {
          display: grid;
          flex: 0 0 42px;
          width: 42px;
          height: 42px;
          place-items: center;
          border-radius: 12px;
          color: var(--brand-primary);
          background: #edf4ed;
        }

        .finance-page .finance-tab-copy {
          display: grid;
          gap: 5px;
          min-width: 0;
          text-align: left;
        }

        .finance-page .finance-tab-copy > span {
          font-size: 14px;
          font-weight: 750;
        }

        .finance-page .finance-tab-copy > small {
          color: var(--muted);
          font-size: 11px;
          font-weight: 500;
        }

        .finance-page .finance-tabs button[aria-selected="true"] {
          border-color: var(--brand-primary);
          color: #fff;
          background: linear-gradient(110deg, #0c5d36 0%, #064b2e 100%);
          box-shadow: 0 5px 14px rgba(27, 62, 46, 0.16);
        }

        .finance-page .finance-tabs button[aria-selected="true"] > .finance-tab-icon {
          color: #fff;
          background: rgba(255, 255, 255, 0.16);
        }

        .finance-page .finance-tabs button[aria-selected="true"] .finance-tab-copy > small {
          color: rgba(255, 255, 255, 0.78);
        }

        .finance-page .finance-overview-cards {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin: 16px;
        }

        .finance-page .finance-overview-card {
          display: grid;
          grid-template-columns: 48px minmax(0, 1fr);
          align-items: center;
          gap: 12px;
          min-width: 0;
          min-height: 70px;
          padding: 11px 14px;
          border: 1px solid transparent;
          border-radius: 12px;
          box-shadow: 0 3px 9px rgba(34, 52, 39, 0.07);
        }

        .finance-page .finance-overview-card-icon {
          display: grid;
          width: 46px;
          height: 46px;
          place-items: center;
          border-radius: 50%;
          color: #16832f;
          background: rgba(255, 255, 255, 0.72);
        }

        .finance-page .finance-overview-card:nth-child(1) {
          border-color: #dcedd9;
          background: linear-gradient(115deg, #f3fbef, #e1f3df);
        }

        .finance-page .finance-overview-card:nth-child(2) .finance-overview-card-icon {
          color: #d99100;
        }

        .finance-page .finance-overview-card:nth-child(2) {
          border-color: #f0e2c3;
          background: linear-gradient(115deg, #fffaf0, #fff0cf);
        }

        .finance-page .finance-overview-card:nth-child(3) .finance-overview-card-icon {
          color: #1683ef;
        }

        .finance-page .finance-overview-card:nth-child(3) {
          border-color: #d9eafa;
          background: linear-gradient(115deg, #f2f9ff, #dff1fc);
        }

        .finance-page .finance-overview-card:nth-child(4) .finance-overview-card-icon {
          color: #9c3cf0;
        }

        .finance-page .finance-overview-card:nth-child(4) {
          border-color: #eadcf5;
          background: linear-gradient(115deg, #fcf5ff, #f1e4fa);
        }

        .finance-page .finance-overview-card > div > span {
          display: block;
          color: #364439;
          font-size: 11px;
          font-weight: 750;
        }

        .finance-page .finance-overview-card strong {
          display: block;
          margin-top: 4px;
          color: #17241b;
          font-size: 19px;
          font-weight: 800;
          overflow-wrap: anywhere;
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

        .finance-page .finance-ledger-table {
          width: 100%;
          min-width: 850px;
          table-layout: fixed;
          border-collapse: separate;
          border-spacing: 0;
          font-size: 11px;
        }

        .finance-page .finance-ledger-table-scroll {
          max-height: 540px;
          overflow: auto;
          scrollbar-color: #9caf98 #edf2eb;
          scrollbar-width: thin;
        }

        .finance-page .finance-ledger-table-scroll::-webkit-scrollbar {
          width: 9px;
          height: 9px;
        }

        .finance-page .finance-ledger-table-scroll::-webkit-scrollbar-track {
          border-radius: 8px;
          background: #edf2eb;
        }

        .finance-page .finance-ledger-table-scroll::-webkit-scrollbar-thumb {
          border: 2px solid #edf2eb;
          border-radius: 8px;
          background: #9caf98;
        }

        .finance-page .finance-payouts-table {
          width: 100%;
          min-width: 1380px;
          table-layout: fixed;
          border-collapse: separate;
          border-spacing: 0;
          font-size: 12px;
        }

        .finance-page .finance-payouts-table thead th {
          position: sticky;
          z-index: 2;
          top: 0;
          padding: 12px 11px;
          border-bottom: 1px solid #dce8d4;
          color: #284833;
          background: #eaf3e4;
          font-size: 10px;
          line-height: 1.3;
          white-space: normal;
        }

        .finance-page .finance-payouts-table tbody td {
          max-width: none;
          padding: 13px 11px;
          color: #28382f;
          font-size: 12px;
          line-height: 1.35;
          overflow-wrap: normal;
          white-space: nowrap;
        }

        .finance-page .finance-payouts-table th:nth-child(1) { width: 8%; }
        .finance-page .finance-payouts-table th:nth-child(2) { width: 9%; }
        .finance-page .finance-payouts-table th:nth-child(3) { width: 11%; }
        .finance-page .finance-payouts-table th:nth-child(4) { width: 11%; }
        .finance-page .finance-payouts-table th:nth-child(5) { width: 6%; }
        .finance-page .finance-payouts-table th:nth-child(6) { width: 9%; }
        .finance-page .finance-payouts-table th:nth-child(7) { width: 10%; }
        .finance-page .finance-payouts-table th:nth-child(8) { width: 10%; }
        .finance-page .finance-payouts-table th:nth-child(9) { width: 9%; }
        .finance-page .finance-payouts-table th:nth-child(10) { width: 8%; }
        .finance-page .finance-payouts-table th:nth-child(11) { width: 9%; }

        .finance-page .finance-send-bill-button {
          min-height: 28px;
          padding: 4px 10px;
          border: 1px solid var(--brand-primary);
          border-radius: 999px;
          background: var(--brand-primary);
          color: #ffffff;
          font-size: 11px;
          font-weight: 650;
          white-space: nowrap;
          cursor: pointer;
        }

        .finance-page .finance-send-bill-button:disabled {
          border-color: #d7e1d7;
          background: #eef3ee;
          color: #6b7c70;
          cursor: not-allowed;
          opacity: 0.85;
        }

        .finance-page .finance-payouts-table tbody td:nth-child(5),
        .finance-page .finance-payouts-table tbody td:nth-child(n + 6):nth-child(-n + 9) {
          text-align: right;
          font-variant-numeric: tabular-nums;
        }

        .finance-page .finance-payouts-table .finance-payout-link {
          display: inline-block;
          white-space: nowrap;
        }

        .finance-page .finance-ledger-table thead th {
          position: sticky;
          z-index: 2;
          top: 0;
          padding: 10px 8px;
          border-bottom: 1px solid #dce8d4;
          color: #284833;
          background: #eaf3e4;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: 0.035em;
          line-height: 1.25;
          white-space: normal;
        }

        .finance-page .finance-ledger-table thead th:first-child {
          border-top-left-radius: 9px;
        }

        .finance-page .finance-ledger-table thead th:last-child {
          border-top-right-radius: 9px;
        }

        .finance-page .finance-ledger-table th:nth-child(1) { width: 11%; }
        .finance-page .finance-ledger-table th:nth-child(2) { width: 8%; }
        .finance-page .finance-ledger-table th:nth-child(3) { width: 15%; }
        .finance-page .finance-ledger-table th:nth-child(4) { width: 11%; }
        .finance-page .finance-ledger-table th:nth-child(5) { width: 6%; }
        .finance-page .finance-ledger-table th:nth-child(6) { width: 14%; }
        .finance-page .finance-ledger-table th:nth-child(7) { width: 7%; }
        .finance-page .finance-ledger-table th:nth-child(8) { width: 8%; }
        .finance-page .finance-ledger-table th:nth-child(9) { width: 7%; }
        .finance-page .finance-ledger-table th:nth-child(10) { width: 7%; }
        .finance-page .finance-ledger-table th:nth-child(11) { width: 6%; }

        .finance-page .finance-ledger-table tbody td,
        .finance-page .finance-ledger-table tfoot td,
        .finance-page .finance-ledger-table tfoot th {
          padding: 9px 8px;
          border-bottom: 1px solid #edf1eb;
          color: #28382f;
          font-size: 11px;
          line-height: 1.3;
          vertical-align: middle;
        }

        .finance-page .finance-ledger-table tbody td {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .finance-page .finance-ledger-table tbody tr:hover {
          background: #f7faf5;
        }

        .finance-page .finance-ledger-table tbody td:nth-child(9),
        .finance-page .finance-ledger-table tbody td:nth-child(10),
        .finance-page .finance-ledger-table tbody td:nth-child(11),
        .finance-page .finance-ledger-table tfoot td {
          text-align: right;
          font-variant-numeric: tabular-nums;
        }

        .finance-page .finance-ledger-table .finance-ledger-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          max-width: 100%;
          min-height: 17px;
          padding: 2px 7px;
          overflow: hidden;
          border: 1px solid transparent;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 650;
          line-height: 1.1;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .finance-page .finance-ledger-pill-entry-sale,
        .finance-page .finance-ledger-pill-status-delivered,
        .finance-page .finance-ledger-pill-status-completed {
          border-color: #b8dfb8;
          color: #246236;
          background: #e8f6e8;
        }

        .finance-page .finance-ledger-pill-entry-return,
        .finance-page .finance-ledger-pill-status-returned,
        .finance-page .finance-ledger-pill-status-cancelled {
          border-color: #efd0c4;
          color: #8d503d;
          background: #fff1eb;
        }

        .finance-page .finance-ledger-pill-entry-exchange,
        .finance-page .finance-ledger-pill-billing {
          border-color: #cbd9ed;
          color: #3d5d86;
          background: #edf4ff;
        }

        .finance-page .finance-ledger-total-row th,
        .finance-page .finance-ledger-total-row td {
          padding-top: 9px;
          padding-bottom: 9px;
          border-top: 1px solid #d9e5d4;
          border-bottom: 0;
          background: #f0f6ec;
          font-size: 9px;
        }

        .finance-page .finance-records-error {
          margin: 16px;
        }

        @media (max-width: 1050px) {
          .finance-page .finance-overview-cards {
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

          .finance-page .finance-hero {
            align-items: flex-start;
            min-height: 0;
            padding: 20px;
          }

          .finance-page .finance-hero-tools {
            min-width: 0;
          }

          .finance-page .finance-hero-live {
            display: none;
          }

          .finance-page .finance-overview-cards {
            gap: 8px;
            margin: 12px;
          }

          .finance-page .finance-overview-card {
            grid-template-columns: 30px minmax(0, 1fr);
            gap: 8px;
            min-height: 72px;
            padding: 10px;
          }

          .finance-page .finance-overview-card-icon {
            width: 30px;
            height: 30px;
          }

          .finance-page .finance-overview-card strong {
            font-size: 14px;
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

          .finance-page .finance-payout-guidance {
            align-items: flex-start;
          }

          .finance-page .finance-record-payout-button {
            width: 100%;
          }
        }

      `}</style>

      <header className="finance-hero">
        <div className="finance-hero-copy">
          <div className="finance-hero-eyebrow">AUMVEDA REVENUE &amp; TRANSACTIONS</div>
          <h1>Finance Overview</h1>
          <p>
            Review vendor sales, completed returns and exchanges, admin
            commission, and payable bills from live finance records.
          </p>
        </div>
        <div className="finance-hero-tools">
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
        </div>
      </header>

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
              <span className="finance-tab-icon">
                {value === 'vendor-ledger'
                  ? <ClipboardList size={19} />
                  : <Coins size={19} />}
              </span>
              <span className="finance-tab-copy">
                <span>{label}</span>
                <small>{description}</small>
              </span>
            </button>
          ))}
        </div>

        <div className="finance-overview-cards" aria-label="Finance totals">
          {(
            section === 'vendor-ledger'
              ? [
                ['Gross sales', sectionTotals?.gross_sales, ShoppingCart],
                ['Admin commission', sectionTotals?.admin_commission, Percent],
                ['Return adjustments', sectionTotals?.return_adjustments, RefreshCw],
                ['Final vendor payable', sectionTotals?.vendor_payable, Wallet],
                ]
              : [
                ['Gross sales', sectionTotals?.gross_sales, ShoppingCart],
                ['Admin commission', sectionTotals?.admin_commission, Percent],
                ['Return adjustments', sectionTotals?.return_adjustments, RefreshCw],
                ['Net payout', sectionTotals?.net_payout, Wallet],
                ]
          ).map(([label, amount, Icon]) => (
            <article className="finance-overview-card" key={label}>
              <span className="finance-overview-card-icon">
                <Icon size={18} />
              </span>
              <div>
                <span>{label}</span>
                <strong>
                  {recordsLoading || invalidDateRange || !sectionTotals
                    ? '—'
                    : formatInr(amount)}
                </strong>
              </div>
            </article>
          ))}
        </div>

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
                Vendor *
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
                <span>Select unpaid order items *</span>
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
                Bank / UPI transfer reference *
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
          {section === 'vendor-payouts' && (
            <button
              type="button"
              className="primary-button finance-record-payout-button"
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
          )}
        </div>

        {section === 'vendor-payouts' && (
          <div className="finance-payout-guidance" role="note">
            <Info size={15} />
            <span>
              Generated bills show the payable after commission and return
              adjustments. Update a bill’s paid status here, or open a row for
              its order details.
            </span>
          </div>
        )}

        {section === 'vendor-ledger' && (
          <div className="finance-ledger-summary">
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
                {section === 'vendor-ledger' ||
                section === 'vendor-payouts'
                  ? `Showing ${filteredItems.length} of ${total.toLocaleString('en-IN')} records`
                  : `Showing ${filteredItems.length} of ${items.length} records`}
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
              <div
                className={`table-scroll${section === 'vendor-ledger' || section === 'vendor-payouts' ? ' finance-ledger-table-scroll' : ''}`}
              >
                <table
                  className={`data-table${section === 'vendor-ledger' ? ' finance-ledger-table' : section === 'vendor-payouts' ? ' finance-payouts-table' : ''}`}
                >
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
                            {section === 'vendor-ledger' &&
                            column === 'entry_type' ? (
                              <span
                                className={`finance-ledger-pill finance-ledger-pill-entry-${item.entry_type === 'sale' ? 'sale' : item.entry_type === 'return' ? 'return' : 'exchange'}`}
                              >
                                {formatValue(item[column], column)}
                              </span>
                            ) : section === 'vendor-ledger' &&
                              column === 'status' ? (
                              <span
                                className={`finance-ledger-pill finance-ledger-pill-status-${String(item.status || '').toLowerCase().replace(/[^a-z0-9-]/g, '-')}`}
                              >
                                {formatValue(item[column], column)}
                              </span>
                            ) : section === 'vendor-ledger' &&
                              column === 'billing_status' ? (
                              <span className="finance-ledger-pill finance-ledger-pill-billing">
                                {formatValue(item[column], column)}
                              </span>
                            ) : section === 'vendor-payouts' &&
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
                            ) : section === 'vendor-payouts' &&
                              column === 'status' &&
                              item.record_type === 'bill' ? (
                              <select
                                className={`finance-bill-status finance-payout-status finance-payout-status-${String(item.status || '').toLowerCase()}`}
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
                            ) : section === 'vendor-payouts' &&
                              column === 'status' ? (
                              <span
                                className={`finance-payout-status finance-payout-status-${String(item.status || '').toLowerCase()}`}
                              >
                                {formatValue(item[column], column)}
                              </span>
                            ) : section === 'vendor-payouts' &&
                              column === 'send_to_vendor' ? (
                              item.record_type === 'bill' ? (
                                <button
                                  type="button"
                                  className="finance-send-bill-button"
                                  disabled={
                                    Boolean(item.sent_to_vendor) ||
                                    sendingBillId === item.bill_id
                                  }
                                  onClick={() =>
                                    handleSendBillToVendor(item.bill_id)
                                  }
                                >
                                  {item.sent_to_vendor
                                    ? 'Sent'
                                    : sendingBillId === item.bill_id
                                      ? 'Sending…'
                                      : 'Send bill'}
                                </button>
                              ) : (
                                '—'
                              )
                            ) : column === 'settlement_period' ? (
                              formatSettlementPeriod(item)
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
                        <td>{formatInr(sectionTotals?.admin_commission)}</td>
                        <td>{formatInr(sectionTotals?.vendor_payable)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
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

      {sendBillDialog.open && sendBillDialog.bill && (
        <div
          className="finance-export-overlay"
          onClick={(event) => {
            if (
              event.target === event.currentTarget &&
              !sendBillDialog.sending
            ) {
              setSendBillDialog({
                open: false,
                bill: null,
                vendorName: '',
                sending: false,
                error: '',
              });
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !sendBillDialog.sending) {
              setSendBillDialog({
                open: false,
                bill: null,
                vendorName: '',
                sending: false,
                error: '',
              });
            }
          }}
        >
          <section
            className="finance-export-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="finance-send-bill-title"
          >
            <div className="finance-export-header">
              <div>
                <h2 id="finance-send-bill-title">Send bill to vendor?</h2>
                <p>
                  Bill{' '}
                  <strong>
                    BILL-{String(sendBillDialog.bill.id).slice(0, 8).toUpperCase()}
                  </strong>{' '}
                  has been generated for{' '}
                  <strong>{sendBillDialog.vendorName || 'this vendor'}</strong>.
                </p>
              </div>
            </div>

            <div className="finance-bill-meta" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <div className="finance-bill-meta-item">
                <span>Bill period</span>
                <strong>
                  {sendBillDialog.bill.period_start} to{' '}
                  {sendBillDialog.bill.period_end}
                </strong>
              </div>
              <div className="finance-bill-meta-item">
                <span>Vendor payable</span>
                <strong>
                  {formatInr(sendBillDialog.bill.vendor_payable)}
                </strong>
              </div>
              <div className="finance-bill-meta-item">
                <span>Payment status</span>
                <strong>
                  {formatValue(sendBillDialog.bill.status, 'status')}
                </strong>
              </div>
              <div className="finance-bill-meta-item">
                <span>Orders included</span>
                <strong>
                  {Number(sendBillDialog.bill.order_count || 0).toLocaleString('en-IN')}
                </strong>
              </div>
            </div>

            {sendBillDialog.error && (
              <p className="finance-export-error" role="alert">
                {sendBillDialog.error}
              </p>
            )}

            <div className="finance-export-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={sendBillDialog.sending}
                onClick={() =>
                  setSendBillDialog({
                    open: false,
                    bill: null,
                    vendorName: '',
                    sending: false,
                    error: '',
                  })
                }
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={sendBillDialog.sending}
                onClick={() =>
                  handleSendBillToVendor(sendBillDialog.bill.id, true)
                }
              >
                {sendBillDialog.sending ? 'Sending…' : 'Send bill to vendor'}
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
