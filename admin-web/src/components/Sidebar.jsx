import { useEffect, useState } from 'react';
import {
  Boxes,
  House,
  Package,
  Image,
  ShoppingBag,
  Star,
  Store,
  Users,
  Wallet,
  Settings,
  RotateCcw,
  TicketPercent,
  Headset,
} from 'lucide-react';

import { useLocation, useNavigate } from 'react-router-dom';
import {
  getSiteSettings,
  SITE_BRANDING_UPDATED_EVENT,
} from '../services/adminService.js';

const ADMIN_PAGES = {
  DASHBOARD: 'Dashboard',
  PRODUCTS: 'Products',
  CATEGORIES: 'Categories',
  CONTENT_MANAGEMENT: 'Content Management',
  COUPONS: 'Coupons',
  VENDORS: 'Vendors',
  CUSTOMERS: 'Customers',
  ORDERS: 'Orders',
  RETURNS: 'Returns',
  REVIEWS: 'Reviews',
  FINANCE: 'Finance',
  SETTINGS: 'Settings',
  SUPPORT: 'Support',
};

const links = [
  [ADMIN_PAGES.DASHBOARD, House, '/admin/dashboard'],
  [ADMIN_PAGES.PRODUCTS, Package, '/admin/products'],
  [ADMIN_PAGES.CATEGORIES, Boxes, '/admin/categories'],
  [ADMIN_PAGES.CONTENT_MANAGEMENT, Image, '/admin/content-management'],
  [ADMIN_PAGES.COUPONS, TicketPercent, '/admin/coupons'],
  [ADMIN_PAGES.VENDORS, Store, '/admin/vendors'],
  [ADMIN_PAGES.CUSTOMERS, Users, '/admin/customers'],
  [ADMIN_PAGES.ORDERS, ShoppingBag, '/admin/orders'],
  [ADMIN_PAGES.RETURNS, RotateCcw, '/admin/returns'],
  [ADMIN_PAGES.REVIEWS, Star, '/admin/reviews'],
  [ADMIN_PAGES.FINANCE, Wallet, '/admin/finance'],
  [ADMIN_PAGES.SETTINGS, Settings, '/admin/settings'],
  [ADMIN_PAGES.SUPPORT, Headset, '/admin/support'],
];

export default function Sidebar({
  open = false,
  onClose = () => {},
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [branding, setBranding] = useState(null);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    let active = true;

    const updateBranding = (value) => {
      if (value && typeof value === 'object') {
        setBranding(value);
        setLogoFailed(false);
      }
    };

    const handleBrandingUpdated = (event) => {
      updateBranding(event.detail);
    };

    getSiteSettings()
      .then((result) => {
        const setting = result?.items?.find(
          (item) => item.setting_key === 'branding'
        );
        if (active) updateBranding(setting?.setting_value);
      })
      .catch((error) => {
        console.error('Unable to load Admin sidebar branding:', error);
      });

    window.addEventListener(
      SITE_BRANDING_UPDATED_EVENT,
      handleBrandingUpdated
    );

    return () => {
      active = false;
      window.removeEventListener(
        SITE_BRANDING_UPDATED_EVENT,
        handleBrandingUpdated
      );
    };
  }, []);

  const getActivePage = () => {
    const currentPath = location.pathname;

    const matchedLink = links.find(([, , path]) => {
      if (path === '/admin/vendors') {
        return (
          currentPath === path ||
          currentPath.startsWith('/admin/vendors/')
        );
      }

      if (path === '/admin/orders') {
        return (
          currentPath === path ||
          currentPath.startsWith('/admin/orders/')
        );
      }

      return currentPath === path;
    });

    if (
      currentPath === '/admin/notifications' ||
      currentPath === '/admin/inventory'
    ) {
      return null;
    }

    return matchedLink?.[0] ?? ADMIN_PAGES.DASHBOARD;
  };

  const activePage = getActivePage();
  const logoUrl = branding?.logo_url
    ? `${branding.logo_url}${branding.logo_url.includes('?') ? '&' : '?'}v=${branding.branding_version || 1}`
    : '';

  const handleNavigate = (path) => {
    navigate(path);
    onClose();
  };

  return (
    <aside className={`sidebar${open ? ' sidebar-open' : ''}`}>
      <button
        type="button"
        className="sidebar-brand"
        onClick={() => handleNavigate('/admin/dashboard')}
        aria-label="Go to dashboard"
      >
        <span className="sidebar-brand-logo-wrap">
          <img
            className="sidebar-brand-logo"
            src={logoUrl && !logoFailed ? logoUrl : '/aumveda-logo.png'}
            alt=""
            onError={() => setLogoFailed(true)}
          />
        </span>
      </button>

      <div className="sidebar-caption">WORKSPACE</div>

      <nav className="sidebar-nav" aria-label="Admin navigation">
        {links.map(([label, Icon, path]) => (
          <button
            key={label}
            type="button"
            className={`sidebar-link${
              activePage === label ? ' active' : ''
            }`}
            aria-current={
              activePage === label ? 'page' : undefined
            }
            onClick={() => handleNavigate(path)}
          >
            <Icon size={19} strokeWidth={1.85} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="status-indicator" />

        <div className="sidebar-footer-info">
          <strong>Aumveda Live Console</strong>
          <small>Holistic Ayurvedic System</small>
        </div>
      </div>
    </aside>
  );
}
