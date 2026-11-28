import { useEffect, useState } from 'react';
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';

import Header from './components/Header.jsx';
import Sidebar from './components/Sidebar.jsx';

import Dashboard from './modules/Dashboard.jsx';
import Products from './modules/Products.jsx';
import Categories from './modules/Categories.jsx';
import Vendors from './modules/Vendors.jsx';
import Customers from './modules/Customers.jsx';
import Orders from './modules/Orders.jsx';
import Returns from './modules/Returns.jsx';
import Inventory from './modules/Inventory.jsx';
import Reviews from './modules/Reviews.jsx';
import Finance from './modules/Finance.jsx';
import VendorPayoutDetails from './modules/VendorPayoutDetails.jsx';
import Settings from './modules/Settings.jsx';
import Login from './modules/Login.jsx';
import Coupons from './modules/Coupons.jsx';
import Notifications from './modules/Notifications.jsx';
import NotificationDetails from './modules/NotificationDetails.jsx';
import Support from './modules/Support.jsx';
import ContentManagement from './modules/ContentManagement.jsx';

import {
  getAdminToken,
  isAdminTokenExpired,
  setAdminToken,
} from './services/api.js';

import './index.css';

function getTableColumnKind(label) {
  const normalized = label.toLowerCase().replace(/\s+/g, ' ').trim();

  if (/action|manage|operation/.test(normalized)) return 'actions';
  if (/status|approval|featured/.test(normalized)) return 'status';
  if (/date|time|created|updated|expires/.test(normalized)) return 'date';
  if (/qty|quantity|stock|rating|count/.test(normalized)) return 'quantity';
  if (/price|amount|payable|commission|sales|revenue|balance|subtotal|discount|tax|fee|paid|unpaid|total/.test(normalized)) {
    return 'currency';
  }
  if (/\bid\b|\bsku\b|\border\b|\breference\b|\btransaction\b|\bcode\b/.test(normalized)) {
    return 'id';
  }

  return 'text';
}

function getExpandedColumnKinds(cells) {
  return Array.from(cells).flatMap((cell) => {
    const kind = getTableColumnKind(cell.textContent || '');
    return Array(Math.max(1, cell.colSpan)).fill(kind);
  });
}

function applyTableColumnKinds(table) {
  const headerRows = Array.from(table.tHead?.rows || []);
  const headerRow = headerRows.length
    ? headerRows[headerRows.length - 1]
    : Array.from(table.rows).find((row) =>
        Array.from(row.cells).some((cell) => cell.tagName === 'TH')
      );

  if (!headerRow) return;

  const kinds = getExpandedColumnKinds(headerRow.cells);
  Array.from(headerRow.cells).forEach((cell) => {
    cell.dataset.columnKind = getTableColumnKind(cell.textContent || '');
  });

  Array.from(table.rows).forEach((row) => {
    if (headerRows.includes(row)) return;
    let columnIndex = 0;
    Array.from(row.cells).forEach((cell) => {
      const kind = kinds[columnIndex] || 'text';
      cell.dataset.columnKind = kind;
      columnIndex += Math.max(1, cell.colSpan);
    });
  });
}

function AdminLayout({ onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const root = document.querySelector('.admin-shell');
    if (!root) return undefined;

    const pendingTables = new Set();
    const collectTables = (node) => {
      const element = node instanceof Element
        ? node
        : node.parentElement;
      if (!element || !root.contains(element)) return;

      const containingTable = element.closest('table');
      if (containingTable) pendingTables.add(containingTable);
      element.querySelectorAll('table').forEach((table) => {
        pendingTables.add(table);
      });
    };

    root.querySelectorAll('table').forEach((table) => {
      pendingTables.add(table);
    });
    pendingTables.forEach(applyTableColumnKinds);
    pendingTables.clear();

    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        collectTables(record.target);
        record.addedNodes.forEach(collectTables);
      });
      pendingTables.forEach(applyTableColumnKinds);
      pendingTables.clear();
    });

    observer.observe(root, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div className="admin-shell">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="admin-main">
        <Header
          onMenuClick={() => setSidebarOpen(true)}
          onLogout={onLogout}
        />

        <main className="page-content">
          <Routes>
            <Route
              path="/admin/dashboard"
              element={<Dashboard />}
            />

            <Route
              path="/admin/products"
              element={<Products />}
            />

            <Route
              path="/admin/categories"
              element={<Categories />}
            />

            <Route
              path="/admin/content-management"
              element={<ContentManagement />}
            />

            <Route
              path="/admin/coupons"
              element={<Coupons />}
            />

            <Route
              path="/admin/vendors"
              element={<Vendors />}
            />

            <Route
              path="/admin/vendors/:vendorId"
              element={<Vendors />}
            />

            <Route
              path="/admin/customers"
              element={<Customers />}
            />

            <Route
              path="/admin/orders"
              element={<Orders />}
            />

            <Route
              path="/admin/orders/:orderId"
              element={<Orders />}
            />

            <Route
              path="/admin/returns"
              element={<Returns />}
            />

            <Route
              path="/admin/inventory"
              element={<Inventory />}
            />

            <Route
              path="/admin/reviews"
              element={<Reviews />}
            />

            <Route
              path="/admin/finance/payouts/:settlementId"
              element={<VendorPayoutDetails />}
            />

            <Route
              path="/admin/finance"
              element={<Finance />}
            />

            <Route
              path="/admin/settings"
              element={<Settings />}
            />

            <Route
              path="/admin/notifications"
              element={<Notifications />}
            />

            <Route
              path="/admin/notifications/:notificationId"
              element={<NotificationDetails />}
            />

            <Route
              path="/admin/support"
              element={<Support />}
            />

            <Route
              path="/admin"
              element={
                <Navigate
                  to="/admin/dashboard"
                  replace
                />
              }
            />

            <Route
              path="*"
              element={
                <Navigate
                  to="/admin/dashboard"
                  replace
                />
              }
            />
          </Routes>
        </main>
      </div>

    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(() => {
    const storedToken = getAdminToken();

    if (storedToken && isAdminTokenExpired(storedToken)) {
      setAdminToken('');
      return '';
    }

    return storedToken;
  });

  const handleLogin = () => {
    setToken(getAdminToken());
  };

  const handleLogout = () => {
    setAdminToken('');
    setToken('');
  };

  return (
    <HashRouter>
      {token ? (
        <AdminLayout onLogout={handleLogout} />
      ) : (
        <Login onLogin={handleLogin} />
      )}
    </HashRouter>
  );
}