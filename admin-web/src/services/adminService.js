import { apiRequest } from './api.js';

const resources = {
  products: '/admin/products',
  categories: '/admin/categories',
  vendors: '/admin/vendors',
  customers: '/admin/customers',
  orders: '/admin/orders',
  inventory: '/admin/inventory/transactions',
  reviews: '/admin/reviews',
  support: '/admin/support/tickets',
};

export const ADMIN_NOTIFICATIONS_UPDATED_EVENT =
  'admin-notifications-updated';
export const SITE_BRANDING_UPDATED_EVENT =
  'site-branding-updated';

function dispatchAdminNotificationsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new Event(ADMIN_NOTIFICATIONS_UPDATED_EVENT)
    );
  }
}

export const getDashboardSummary = (params = {}) => {
  const query = new URLSearchParams(params);
  const queryString = query.toString();

  return apiRequest(
    `/admin/dashboard/summary${queryString ? `?${queryString}` : ''}`
  );
};

export const getSiteSettings = () =>
  apiRequest('/admin/settings');

const editableSettingKeys = new Set([
  'branding',
  'inventory.low_stock_threshold',
]);

export async function updateSiteSetting(settingKey, changes) {
  if (!editableSettingKeys.has(settingKey)) {
    throw new Error(`Unsupported site setting: ${settingKey}`);
  }

  const result = await apiRequest(
    `/admin/settings/${encodeURIComponent(settingKey)}`,
    {
      method: 'PATCH',
      body: changes instanceof FormData
        ? changes
        : JSON.stringify(changes),
    }
  );

  if (
    settingKey === 'branding' &&
    typeof window !== 'undefined'
  ) {
    window.dispatchEvent(
      new CustomEvent(
        SITE_BRANDING_UPDATED_EVENT,
        { detail: result?.item?.setting_value }
      )
    );
  }

  return result;
}

export function getResource(resource, params = {}) {
  const path = resources[resource];

  if (!path) {
    throw new Error(
      `Unsupported admin resource: ${resource}`
    );
  }

  const query = new URLSearchParams(params);
  const queryString = query.toString();

  return apiRequest(
    `${path}${queryString ? `?${queryString}` : ''}`
  );
}

const financeSections = new Set([
  'vendor-ledger',
  'vendor-payouts',
  'vendor-payouts/overview',
]);

export function getFinanceRecords(section, params = {}) {
  if (!financeSections.has(section)) {
    throw new Error(`Unsupported finance section: ${section}`);
  }

  const query = new URLSearchParams(params);
  const queryString = query.toString();

  return apiRequest(
    `/admin/finance/${section}${
      queryString ? `?${queryString}` : ''
    }`
  );
}

export function getFinanceSummary(params = {}) {
  const query = new URLSearchParams(params);
  const queryString = query.toString();

  return apiRequest(
    `/admin/finance/summary${
      queryString ? `?${queryString}` : ''
    }`
  );
}

export const getVendorPayoutEligibility = (vendorId) =>
  apiRequest(
    `/admin/finance/vendor-payouts/eligibility/${encodeURIComponent(
      vendorId
    )}`
  );

export const getVendorPayoutSettlement = (settlementId) =>
  apiRequest(
    `/admin/finance/vendor-payouts/settlements/${encodeURIComponent(
      settlementId
    )}`
  );

export const createVendorPayout = (payload) =>
  apiRequest('/admin/finance/vendor-payouts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const createVendorBill = (payload) =>
  apiRequest('/admin/finance/vendor-bills', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateVendorBillStatus = (billId, status) =>
  apiRequest(
    `/admin/finance/vendor-bills/${encodeURIComponent(billId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );

export const sendVendorBillToVendor = (billId) =>
  apiRequest(
    `/admin/finance/vendor-bills/${encodeURIComponent(billId)}/send`,
    {
      method: 'POST',
    }
  );

/* ============================================================
   CATEGORIES
============================================================ */

export const createCategory = (category) =>
  apiRequest('/admin/categories', {
    method: 'POST',
    body: JSON.stringify({
      name: category.name.trim(),
      slug: category.slug.trim().toLowerCase(),
      parent_id: category.parent_id || null,
      description: category.description || null,
      image_url: category.image_url || null,
      show_on_home: category.show_on_home ?? false,
      home_sort_order: Number(
        category.home_sort_order ?? 0
      ),
      sort_order: Number(
        category.sort_order ?? 0
      ),
      is_active: category.is_active ?? true,
    }),
  });

/* ============================================================
   PRODUCTS
============================================================ */

export const getProduct = (productId) =>
  apiRequest(
    `/admin/products/${encodeURIComponent(productId)}`
  );

export const createProduct = (product) =>
  apiRequest('/admin/products', {
    method: 'POST',
    body: JSON.stringify(product),
  });

export const updateProduct = (productId, product) =>
  apiRequest(
    `/admin/products/${encodeURIComponent(productId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(product),
    }
  );
export const updateProductApproval = (
  productId,
  approvalStatus,
  rejectionReason
) => {
  const query = new URLSearchParams({
    approval_status: approvalStatus,
  });
  if (rejectionReason) {
    query.set('rejection_reason', rejectionReason);
  }

  return apiRequest(
    `/admin/products/${encodeURIComponent(
      productId
    )}/approval?${query.toString()}`,
    {
      method: 'PATCH',
    }
  );
};

export const reviewProductRevision = (
  productId,
  revisionId,
  approvalStatus
) =>
  apiRequest(
    `/admin/products/${encodeURIComponent(
      productId
    )}/revision/${encodeURIComponent(
      revisionId
    )}/approval?approval_status=${encodeURIComponent(
      approvalStatus
    )}`,
    {
      method: 'PATCH',
    }
  );

export const reviewProductDeletionRequest = (
  productId,
  requestId,
  approvalStatus
) =>
  apiRequest(
    `/admin/products/${encodeURIComponent(
      productId
    )}/deletion-request/${encodeURIComponent(
      requestId
    )}/approval?approval_status=${encodeURIComponent(
      approvalStatus
    )}`,
    {
      method: 'PATCH',
    }
  );

export const archiveProduct = (productId) =>
  apiRequest(
    `/admin/products/${encodeURIComponent(productId)}`,
    {
      method: 'DELETE',
    }
  );

/* ============================================================
   RESOURCE STATUS
============================================================ */

export function updateResourceStatus(
  resource,
  id,
  value
) {
  const encodedId = encodeURIComponent(id);

  if (resource === 'orders') {
    return apiRequest(
      `/admin/orders/${encodedId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: value,
        }),
      }
    );
  }

  const paths = {
    products:
      `/admin/products/${encodedId}/status?new_status=${encodeURIComponent(
        value
      )}`,

    vendors:
      `/admin/vendors/${encodedId}/status?new_status=${encodeURIComponent(
        value
      )}`,

    customers:
      `/admin/customers/${encodedId}/active?is_active=${encodeURIComponent(
        value
      )}`,
  };

  if (!paths[resource]) {
    throw new Error(
      `Status updates are not supported for ${resource}.`
    );
  }

  return apiRequest(paths[resource], {
    method: 'PATCH',
  });
}

export const deleteAdminReview = (reviewId) =>
  apiRequest(
    `/admin/reviews/${encodeURIComponent(reviewId)}`,
    {
      method: 'DELETE',
    }
  );

export const updateCustomer = (customerId, changes) =>
  apiRequest(
    `/admin/customers/${encodeURIComponent(customerId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(changes),
    }
  );

/* ============================================================
   CATEGORY UPDATE
============================================================ */

export const updateCategory = (
  categoryId,
  category
) =>
  apiRequest(
    `/admin/categories/${encodeURIComponent(
      categoryId
    )}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        name: category.name.trim(),
        slug: category.slug
          .trim()
          .toLowerCase(),
        parent_id: category.parent_id || null,
        description:
          category.description ?? null,
        image_url:
          category.image_url ?? null,
      }),
    }
  );

export const uploadCategoryImage = (categoryId, file) => {
  const body = new FormData();
  body.append('file', file);

  return apiRequest(
    `/admin/categories/${encodeURIComponent(categoryId)}/image`,
    {
      method: 'POST',
      body,
    }
  );
};

// Update category settings
export const updateCategorySettings = (
  categoryId,
  changes
) =>
  apiRequest(
    `/admin/categories/${encodeURIComponent(
      categoryId
    )}`,
    {
      method: 'PATCH',
      body: JSON.stringify(changes),
    }
  );

// Delete category
export const deleteCategory = (categoryId) =>
  apiRequest(
    `/admin/categories/${encodeURIComponent(
      categoryId
    )}`,
    {
      method: 'DELETE',
    }
  );

/* ============================================================
   VENDORS
============================================================ */

export const updateVendorActiveStatus = (
  vendorId,
  isActive
) =>
  apiRequest(
    `/admin/vendors/${encodeURIComponent(
      vendorId
    )}/active?is_active=${isActive}`,
    {
      method: 'PATCH',
    }
  );

export const getVendorDetails = (vendorId) =>
  apiRequest(
    `/admin/vendors/${encodeURIComponent(vendorId)}/details`
  );

export async function createVendor(payload) {
  return apiRequest('/admin/vendors/create', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/* ============================================================
   INVENTORY
============================================================ */

export const getInventoryStock = (
  params = {}
) => {
  const query = new URLSearchParams(params)
    .toString();

  return apiRequest(
    `/admin/inventory/stock${
      query ? `?${query}` : ''
    }`
  );
};

export const adjustInventoryStock = (
  payload
) =>
  apiRequest(
    '/admin/inventory/stock/adjust',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );

/* ============================================================
   ORDERS
============================================================ */

export const getOrderDetails = (orderId) =>
  apiRequest(
    `/admin/orders/${encodeURIComponent(orderId)}`
  );

export const markCodPaymentSuccessful = (orderId) =>
  apiRequest(
    `/admin/orders/${encodeURIComponent(orderId)}/payment-status`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        payment_status: 'paid',
      }),
    }
  );

/* ============================================================
   ORDER INVOICE
============================================================ */

export const downloadOrderInvoice = async (orderId) => {
  const token = localStorage.getItem('admin_access_token');

  if (!token) {
    throw new Error('Admin authentication required.');
  }

  const baseUrl =
    import.meta.env.VITE_API_BASE_URL ||
    'http://127.0.0.1:8001/api/v1';

  const response = await fetch(
    `${baseUrl}/admin/orders/${encodeURIComponent(orderId)}/invoice`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    let message = 'Unable to download invoice.';

    try {
      const errorData = await response.json();
      message = errorData.detail || message;
    } catch {
      // Response was not JSON.
    }

    throw new Error(message);
  }

  return response.blob();
};

/* ============================================================
   RETURNS
============================================================ */

export const getReturnRequests = (
  params = {}
) => {
  const query = new URLSearchParams();

  if (params.status) {
    query.set('status', params.status);
  }

  query.set(
    'limit',
    String(params.limit ?? 50)
  );

  query.set(
    'offset',
    String(params.offset ?? 0)
  );

  return apiRequest(
    `/admin/returns?${query.toString()}`
  );
};

export const updateReturnRequestStatus = (
  returnId,
  status,
  notes = ''
) => {
  if (!returnId) {
    throw new Error(
      'Return request ID is required.'
    );
  }

  return apiRequest(
    `/admin/returns/${encodeURIComponent(
      returnId
    )}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        ...(notes.trim()
          ? { notes: notes.trim() }
          : {}),
      }),
    }
  );
};

/* ============================================================
   PRODUCT IMAGES
============================================================ */

export const replaceProductImage = (
  productId,
  imageId,
  file
) => {
  const body = new FormData();

  body.append('file', file);

  return apiRequest(
    `/admin/products/${encodeURIComponent(
      productId
    )}/images/${encodeURIComponent(
      imageId
    )}/replace`,
    {
      method: 'POST',
      body,
    }
  );
};

export const addProductImage = (
  productId,
  image,
  file
) => {
  const body = new FormData();

  body.append('file', file);
  body.append(
    'alt_text',
    image.alt_text || ''
  );
  body.append(
    'sort_order',
    String(image.sort_order ?? 0)
  );
  body.append(
    'is_primary',
    String(Boolean(image.is_primary))
  );

  if (image.variant_id) {
    body.append(
      'variant_id',
      image.variant_id
    );
  }

  return apiRequest(
    `/admin/products/${encodeURIComponent(
      productId
    )}/images`,
    {
      method: 'POST',
      body,
    }
  );
};

/* ============================================================
   COUPONS
============================================================ */

export const getCoupons = (params = {}) => {
  const query = new URLSearchParams(params)
    .toString();

  return apiRequest(
    `/admin/coupons${
      query ? `?${query}` : ''
    }`
  );
};

export const createCoupon = (coupon) =>
  apiRequest('/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(coupon),
  });

export const updateCoupon = (
  couponId,
  coupon
) =>
  apiRequest(
    `/admin/coupons/${encodeURIComponent(
      couponId
    )}`,
    {
      method: 'PATCH',
      body: JSON.stringify(coupon),
    }
  );

export const updateCouponActiveStatus = (
  couponId,
  isActive
) =>
  apiRequest(
    `/admin/coupons/${encodeURIComponent(
      couponId
    )}/active?is_active=${isActive}`,
    {
      method: 'PATCH',
    }
  );

/* ============================================================
   NOTIFICATIONS
============================================================ */

export const getAdminNotifications = (
  params = {}
) => {
  const query = new URLSearchParams();

  if (
    params.is_read !== undefined &&
    params.is_read !== ''
  ) {
    query.set(
      'is_read',
      String(params.is_read)
    );
  }

  if (params.notification_type) {
    query.set(
      'notification_type',
      params.notification_type
    );
  }

  query.set(
    'limit',
    String(params.limit ?? 50)
  );

  query.set(
    'offset',
    String(params.offset ?? 0)
  );

  return apiRequest(
    `/admin/notifications?${query.toString()}`
  );
};

export const getAdminActivity = (params = {}) => {
  const query = new URLSearchParams({
    limit: String(params.limit ?? 100),
    offset: String(params.offset ?? 0),
  });

  return apiRequest(`/admin/activity?${query.toString()}`);
};

export const getAdminUnreadCount = () =>
  apiRequest(
    '/admin/notifications/unread-count'
  );

export const getAdminNotification = (notificationId) => {
  if (!notificationId) {
    throw new Error('Notification ID is required.');
  }

  return apiRequest(
    `/admin/notifications/${encodeURIComponent(notificationId)}`
  );
};

export const markAdminNotificationRead = async (
  notificationId
) => {
  if (!notificationId) {
    throw new Error('Notification ID is required.');
  }

  const result = await apiRequest(
    `/admin/notifications/${encodeURIComponent(
      notificationId
    )}/read`,
    {
      method: 'PATCH',
    }
  );
  dispatchAdminNotificationsUpdated();
  return result;
};

export const markAdminNotificationUnread = async (
  notificationId
) => {
  if (!notificationId) {
    throw new Error('Notification ID is required.');
  }

  const result = await apiRequest(
    `/admin/notifications/${encodeURIComponent(
      notificationId
    )}/unread`,
    {
      method: 'PATCH',
    }
  );
  dispatchAdminNotificationsUpdated();
  return result;
};

export const markAllAdminNotificationsRead = async () => {
  const result = await apiRequest(
    '/admin/notifications/read-all',
    {
      method: 'PATCH',
    }
  );
  dispatchAdminNotificationsUpdated();
  return result;
};

/* ============================================================
   SUPPORT
============================================================ */

export async function getSupportSummary() {
  return apiRequest(
    '/admin/support/summary'
  );
}

export async function getSupportTickets(
  params = {}
) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(
    ([key, value]) => {
      if (
        value !== undefined &&
        value !== null &&
        value !== ''
      ) {
        query.append(key, value);
      }
    }
  );

  const queryString = query.toString();

  return apiRequest(
    `/admin/support/tickets${
      queryString
        ? `?${queryString}`
        : ''
    }`
  );
}

export async function getSupportTicket(
  ticketId
) {
  return apiRequest(
    `/admin/support/tickets/${ticketId}`
  );
}

export async function updateSupportTicket(
  ticketId,
  payload
) {
  return apiRequest(
    `/admin/support/tickets/${ticketId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function replySupportTicket(
  ticketId,
  message
) {
  return apiRequest(
    `/admin/support/tickets/${ticketId}/reply`,
    {
      method: 'POST',
      body: JSON.stringify({
        message,
      }),
    }
  );
}

/* ============================================================
   APP PROMOTIONAL BANNERS
   Deals of the Week / Home Banner
============================================================ */

export async function getBanners(
  params = {}
) {
  const query = new URLSearchParams();

  if (params.platform) {
    query.append('platform', params.platform);
  }

  if (params.placement) {
    query.append('placement', params.placement);
  }

  if (params.publish_status) {
    query.append('publish_status', params.publish_status);
  }

  const queryString = query.toString();

  return apiRequest(
    `/admin/banners${
      queryString ? `?${queryString}` : ''
    }`
  );
}

export async function getWebCategoryCampaignBanners() {
  return getBanners({
    platform: 'web',
    placement: 'category-campaign',
  });
}

export async function getWebHeroBanners() {
  return apiRequest(
    '/admin/banners?platform=web&placement=hero'
  );
}

export async function createWebHeroBanner(formData) {
  return apiRequest('/admin/banners', {
    method: 'POST',
    body: formData,
  });
}

export async function createBanner(
  formData
) {
  return apiRequest('/admin/banners', {
    method: 'POST',
    body: formData,
  });
}

export async function updateBanner(bannerId, formData) {
  return apiRequest(
    `/admin/banners/${encodeURIComponent(bannerId)}`,
    {
      method: 'PATCH',
      body: formData,
    }
  );
}

export async function deleteBanner(bannerId) {
  return apiRequest(
    `/admin/banners/${encodeURIComponent(bannerId)}`,
    {
      method: 'DELETE',
    }
  );
}

/* ============================================================
   APP CATEGORY BANNERS
============================================================ */

export async function getCategoryBanners(
  params = {}
) {
  const query = new URLSearchParams();

  if (params.category_id) {
    query.append(
      'category_id',
      params.category_id
    );
  }

  if (params.publish_status) {
    query.append(
      'publish_status',
      params.publish_status
    );
  }

  const queryString = query.toString();

  return apiRequest(
    `/admin/banners/category${
      queryString
        ? `?${queryString}`
        : ''
    }`
  );
}

export async function createCategoryBanner(
  formData
) {
  return apiRequest(
    '/admin/banners/category',
    {
      method: 'POST',
      body: formData,
    }
  );
}

/* ============================================================
   ADMIN CATEGORY CAMPAIGNS
============================================================ */

export async function getCategoryCampaigns(params = {}) {
  const query = new URLSearchParams();

  // App or Web
  if (params.platform) {
    query.append('platform', params.platform);
  }

  // Optional category filter
  if (params.category_id) {
    query.append('category_id', params.category_id);
  }

  // Optional active/inactive filter
  if (params.is_active !== undefined) {
    query.append('is_active', String(params.is_active));
  }

  const queryString = query.toString();

  return apiRequest(
    `/admin/banners/category-campaigns${
      queryString ? `?${queryString}` : ''
    }`
  );
}

export async function createCategoryCampaign(formData) {
  return apiRequest('/admin/banners/category-campaigns', {
    method: 'POST',
    body: formData,
  });
}

export async function updateCategoryCampaign(
  campaignId,
  formData
) {
  return apiRequest(
    `/admin/banners/category-campaigns/${encodeURIComponent(
      campaignId
    )}`,
    {
      method: 'PATCH',
      body: formData,
    }
  );
}

export async function deleteCategoryCampaign(
  campaignId,
  platform
) {
  const query = new URLSearchParams();

  query.append('platform', platform);

  return apiRequest(
    `/admin/banners/category-campaigns/${encodeURIComponent(
      campaignId
    )}?${query.toString()}`,
    {
      method: 'DELETE',
    }
  );
}

export async function getShopByNeedImages() {
  return apiRequest('/admin/banners/storage/shop-by-need');
}

export async function syncShopByNeed() {
  return apiRequest(
    '/admin/banners/storage/sync-shop-by-need',
    {
      method: 'POST',
    }
  );
}

export async function getMainPromoBanners() {
  return apiRequest(
    '/admin/banners/storage/main-promo-banner'
  );
}

export async function syncMainPromoBanners() {
  return apiRequest(
    '/admin/banners/storage/sync-main-promo-banner',
    {
      method: 'POST',
    }
  );
}
// ============================================================
// CONTENT MANAGEMENT
// ============================================================

// ============================================================
// CONTENT MANAGEMENT
// ============================================================

/* ============================================================
   CONTENT MANAGEMENT - SECTIONS
============================================================ */

export async function getContentManagementSections(
  platform = 'web',
  pageKey = 'home'
) {
  const query = new URLSearchParams({
    platform,
    page_key: pageKey,
  });

  return apiRequest(
    `/admin/content-management?${query.toString()}`
  );
}

export async function getContentManagementSection(
  sectionId
) {
  if (!sectionId) {
    throw new Error('Section ID is required.');
  }

  return apiRequest(
    `/admin/content-management/sections/${encodeURIComponent(
      sectionId
    )}`
  );
}

export async function uploadContentManagementImage(
  sectionId,
  image
) {
  if (!sectionId) {
    throw new Error('Section ID is required.');
  }

  if (!(image instanceof File)) {
    throw new Error('An image file is required.');
  }

  const formData = new FormData();
  formData.append('image', image);

  return apiRequest(
    `/admin/content-management/sections/${encodeURIComponent(
      sectionId
    )}/image`,
    {
      method: 'POST',
      body: formData,
    }
  );
}

export async function createContentManagementSection(
  payload
) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Section data is required.');
  }

  return apiRequest(
    '/admin/content-management/sections',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function updateContentManagementSection(
  sectionId,
  payload
) {
  if (!sectionId) {
    throw new Error('Section ID is required.');
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('Section data is required.');
  }

  return apiRequest(
    `/admin/content-management/sections/${encodeURIComponent(
      sectionId
    )}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function updateContentManagementVisibility(
  sectionId,
  isVisible
) {
  if (!sectionId) {
    throw new Error('Section ID is required.');
  }

  return apiRequest(
    `/admin/content-management/sections/${encodeURIComponent(
      sectionId
    )}/visibility`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        is_visible: Boolean(isVisible),
      }),
    }
  );
}

export async function reorderContentManagementSections(
  sections
) {
  if (!Array.isArray(sections)) {
    throw new Error('Sections must be an array.');
  }

  return apiRequest(
    '/admin/content-management/sections/reorder',
    {
      method: 'POST',
      body: JSON.stringify({
        sections: sections.map(
          (section, index) => ({
            id: section.id,
            sort_order: index + 1,
          })
        ),
      }),
    }
  );
}

export async function deleteContentManagementSection(
  sectionId
) {
  if (!sectionId) {
    throw new Error('Section ID is required.');
  }

  return apiRequest(
    `/admin/content-management/sections/${encodeURIComponent(
      sectionId
    )}`,
    {
      method: 'DELETE',
    }
  );
}


/* ============================================================
   CONTENT MANAGEMENT - SECTION ITEMS
============================================================ */

export async function getContentManagementItems(
  sectionId
) {
  if (!sectionId) {
    throw new Error('Section ID is required.');
  }

  return apiRequest(
    `/admin/content-management/sections/${encodeURIComponent(
      sectionId
    )}/items`
  );
}

export async function createContentManagementItem(
  sectionId,
  payload
) {
  if (!sectionId) {
    throw new Error('Section ID is required.');
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('Item data is required.');
  }

  return apiRequest(
    `/admin/content-management/sections/${encodeURIComponent(
      sectionId
    )}/items`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function updateContentManagementItem(
  itemId,
  payload
) {
  if (!itemId) {
    throw new Error('Item ID is required.');
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('Item data is required.');
  }

  return apiRequest(
    `/admin/content-management/items/${encodeURIComponent(
      itemId
    )}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteContentManagementItem(
  itemId
) {
  if (!itemId) {
    throw new Error('Item ID is required.');
  }

  return apiRequest(
    `/admin/content-management/items/${encodeURIComponent(
      itemId
    )}`,
    {
      method: 'DELETE',
    }
  );
}
/* ============================================================
   FAQ MANAGEMENT
============================================================ */

export const getFAQSummary = () =>
  apiRequest('/admin/faqs/summary');

export const getFAQCategories = () =>
  apiRequest('/admin/faqs/categories');

export const createFAQCategory = (category) =>
  apiRequest('/admin/faqs/categories', {
    method: 'POST',
    body: JSON.stringify({
      name: category.name?.trim(),
      slug: category.slug?.trim().toLowerCase(),
      description: category.description?.trim() || null,
      sort_order: Number(category.sort_order ?? 0),
      is_active: category.is_active ?? true,
    }),
  });

export const updateFAQCategory = (categoryId, category) =>
  apiRequest(`/admin/faqs/categories/${encodeURIComponent(categoryId)}`, {
    method: 'PUT',
    body: JSON.stringify({
      ...(category.name !== undefined && {
        name: category.name.trim(),
      }),
      ...(category.slug !== undefined && {
        slug: category.slug.trim().toLowerCase(),
      }),
      ...(category.description !== undefined && {
        description: category.description?.trim() || null,
      }),
      ...(category.sort_order !== undefined && {
        sort_order: Number(category.sort_order),
      }),
      ...(category.is_active !== undefined && {
        is_active: Boolean(category.is_active),
      }),
    }),
  });

export const deleteFAQCategory = (categoryId) =>
  apiRequest(
    `/admin/faqs/categories/${encodeURIComponent(categoryId)}`,
    {
      method: 'DELETE',
    }
  );

export const getFAQs = (params = {}) => {
  const query = new URLSearchParams();

  if (params.category_id) {
    query.append('category_id', params.category_id);
  }

  if (params.is_active !== undefined) {
    query.append('is_active', String(params.is_active));
  }

  const queryString = query.toString();

  return apiRequest(
    `/admin/faqs${queryString ? `?${queryString}` : ''}`
  );
};

export const getFAQ = (faqId) => {
  if (!faqId) {
    throw new Error('FAQ ID is required.');
  }

  return apiRequest(
    `/admin/faqs/${encodeURIComponent(faqId)}`
  );
};

export const createFAQ = (faq) =>
  apiRequest('/admin/faqs', {
    method: 'POST',
    body: JSON.stringify({
      category_id: faq.category_id,
      question: faq.question?.trim(),
      answer: faq.answer?.trim(),
      keywords: Array.isArray(faq.keywords)
        ? faq.keywords
        : [],
      priority: Number(faq.priority ?? 0),
      sort_order: Number(faq.sort_order ?? 0),
      is_active: faq.is_active ?? true,
    }),
  });

export const updateFAQ = (faqId, faq) =>
  apiRequest(`/admin/faqs/${encodeURIComponent(faqId)}`, {
    method: 'PUT',
    body: JSON.stringify({
      ...(faq.category_id !== undefined && {
        category_id: faq.category_id,
      }),
      ...(faq.question !== undefined && {
        question: faq.question.trim(),
      }),
      ...(faq.answer !== undefined && {
        answer: faq.answer.trim(),
      }),
      ...(faq.keywords !== undefined && {
        keywords: Array.isArray(faq.keywords)
          ? faq.keywords
          : [],
      }),
      ...(faq.priority !== undefined && {
        priority: Number(faq.priority),
      }),
      ...(faq.sort_order !== undefined && {
        sort_order: Number(faq.sort_order),
      }),
      ...(faq.is_active !== undefined && {
        is_active: Boolean(faq.is_active),
      }),
    }),
  });

export const updateFAQStatus = (faqId, isActive) =>
  apiRequest(
    `/admin/faqs/${encodeURIComponent(
      faqId
    )}/status?is_active=${encodeURIComponent(
      Boolean(isActive)
    )}`,
    {
      method: 'PATCH',
    }
  );

export const deleteFAQ = (faqId) =>
  apiRequest(
    `/admin/faqs/${encodeURIComponent(faqId)}`,
    {
      method: 'DELETE',
    }
  );