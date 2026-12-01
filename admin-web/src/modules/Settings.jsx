import { useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  Image,
  Info,
  RefreshCw,
  Save,
  Search,
  Settings as SettingsIcon,
} from 'lucide-react';

import {
  getSiteSettings,
  updateSiteSetting,
} from '../services/adminService.js';

const BRANDING_KEY = 'branding';
const INVENTORY_THRESHOLD_KEY = 'inventory.low_stock_threshold';
const MAX_LOGO_SIZE = 10 * 1024 * 1024;
const LOGO_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function formatValue(value) {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Enabled' : 'Disabled';
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

function formatDate(value) {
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
}

function findSetting(items, key) {
  return items.find((item) => item.setting_key === key);
}

export default function Settings() {
  const [items, setItems] = useState([]);
  const [brandingDraft, setBrandingDraft] = useState({
    site_name: '',
    logo_url: '',
    favicon_url: '',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [thresholdDraft, setThresholdDraft] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    getSiteSettings()
      .then((result) => {
        if (!active) return;

        const nextItems = Array.isArray(result?.items)
          ? result.items
          : [];
        const brandingValue =
          findSetting(nextItems, BRANDING_KEY)?.setting_value ?? {};
        const thresholdValue =
          findSetting(nextItems, INVENTORY_THRESHOLD_KEY)?.setting_value;

        setItems(nextItems);
        setBrandingDraft({
          site_name:
            typeof brandingValue.site_name === 'string'
              ? brandingValue.site_name
              : '',
          logo_url:
            typeof brandingValue.logo_url === 'string'
              ? brandingValue.logo_url
              : '',
          favicon_url:
            typeof brandingValue.favicon_url === 'string'
              ? brandingValue.favicon_url
              : '',
        });
        setThresholdDraft(
          thresholdValue == null ? '' : String(thresholdValue)
        );
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.message || 'Unable to load site settings.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reload]);

  const otherSettings = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items
      .filter(
        (item) =>
          item.setting_key !== BRANDING_KEY &&
          item.setting_key !== INVENTORY_THRESHOLD_KEY
      )
      .filter((item) => {
        if (!query) return true;
        return `${item.setting_key ?? ''} ${formatValue(item.setting_value)}`
          .toLowerCase()
          .includes(query);
      });
  }, [items, search]);

  const replaceSetting = (updatedItem) => {
    setItems((current) => {
      const exists = current.some(
        (item) => item.setting_key === updatedItem.setting_key
      );
      return exists
        ? current.map((item) =>
            item.setting_key === updatedItem.setting_key
              ? updatedItem
              : item
          )
        : [...current, updatedItem];
    });
  };

  const handleLogoFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!LOGO_TYPES.has(file.type)) {
      setError('Choose a JPG, PNG, or WebP logo image.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      setError('Logo images must be smaller than 10 MB.');
      event.target.value = '';
      return;
    }

    setError('');
    setSuccess('');
    setLogoFile(file);
    setLogoPreview('');

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoPreview(reader.result);
      }
    };
    reader.onerror = () => {
      setError('Unable to preview the selected logo image.');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBranding = async (event) => {
    event.preventDefault();
    setSavingKey(BRANDING_KEY);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      formData.append('site_name', brandingDraft.site_name);
      formData.append('logo_url', brandingDraft.logo_url);
      formData.append('favicon_url', brandingDraft.favicon_url);
      if (logoFile) {
        formData.append('logo_file', logoFile);
      }

      const result = await updateSiteSetting(BRANDING_KEY, formData);
      replaceSetting(result.item);
      setBrandingDraft({
        site_name: result.item.setting_value.site_name,
        logo_url: result.item.setting_value.logo_url,
        favicon_url: result.item.setting_value.favicon_url,
      });
      setLogoFile(null);
      setLogoPreview('');
      setSuccess('Branding settings saved.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to save branding settings.');
    } finally {
      setSavingKey('');
    }
  };

  const handleSaveThreshold = async (event) => {
    event.preventDefault();
    const threshold = Number(thresholdDraft);

    if (
      !Number.isInteger(threshold) ||
      threshold < 0 ||
      threshold > 100000
    ) {
      setError('Enter a whole-number threshold between 0 and 100,000.');
      setSuccess('');
      return;
    }

    setSavingKey(INVENTORY_THRESHOLD_KEY);
    setError('');
    setSuccess('');

    try {
      const result = await updateSiteSetting(
        INVENTORY_THRESHOLD_KEY,
        { setting_value: threshold }
      );
      replaceSetting(result.item);
      setThresholdDraft(String(result.item.setting_value));
      setSuccess('Inventory threshold saved.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to save the inventory threshold.');
    } finally {
      setSavingKey('');
    }
  };

  const handleRefresh = () => {
    setLoading(true);
    setError('');
    setSuccess('');
    setLogoFile(null);
    setLogoPreview('');
    setReload((value) => value + 1);
  };

  return (
    <section className="module-page settings-page">
      <div className="settings-hero">
        <div className="settings-hero-copy">
          <span>SITE CONFIGURATION</span>
          <h2>Site Settings</h2>
          <p>Manage your brand, site identity and key configurations.</p>
        </div>
        <div className="settings-hero-actions">
          <span className="settings-hero-badge">
            <span />
            Editable
          </span>
          <button
            type="button"
            className="settings-hero-refresh"
            onClick={handleRefresh}
            disabled={loading || Boolean(savingKey)}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="error-state" role="alert">{error}</div>}
      {success && <div className="settings-success" role="status">{success}</div>}

      {loading ? (
        <div className="loading-state">Loading site settings…</div>
      ) : (
        <>
          <div className="settings-grid">
            <section className="settings-card branding-card">
              <div className="settings-card-heading">
                <span className="settings-icon"><Image size={18} /></span>
                <div>
                  <h2>Brand identity</h2>
                  <p>Update the name and public logo assets used across the storefront.</p>
                </div>
              </div>

              <form className="settings-form" onSubmit={handleSaveBranding}>
                <label>
                  Site name *
                  <input
                    type="text"
                    maxLength={100}
                    value={brandingDraft.site_name}
                    disabled={Boolean(savingKey)}
                    onChange={(event) =>
                      setBrandingDraft((current) => ({
                        ...current,
                        site_name: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label>
                  Logo URL
                  <input
                    type="url"
                    maxLength={2048}
                    value={brandingDraft.logo_url}
                    disabled={Boolean(savingKey)}
                    onChange={(event) => {
                      setBrandingDraft((current) => ({
                        ...current,
                        logo_url: event.target.value,
                      }));
                      setLogoFile(null);
                      setLogoPreview('');
                    }}
                  />
                </label>
                <div className="settings-logo-picker">
                  {(logoPreview || brandingDraft.logo_url) && (
                    <img
                      className="settings-logo-preview"
                      src={logoPreview || brandingDraft.logo_url}
                      alt="Brand logo preview"
                    />
                  )}
                  <label className="settings-gallery-button">
                    <Image size={15} />
                    Choose from gallery
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleLogoFileChange}
                      disabled={Boolean(savingKey)}
                    />
                  </label>
                  <span>
                    {logoFile
                      ? `${logoFile.name} selected`
                      : 'JPG, PNG, or WebP · up to 10 MB'}
                  </span>
                </div>
                <label>
                  Favicon URL
                  <input
                    type="url"
                    maxLength={2048}
                    value={brandingDraft.favicon_url}
                    disabled={Boolean(savingKey)}
                    onChange={(event) =>
                      setBrandingDraft((current) => ({
                        ...current,
                        favicon_url: event.target.value,
                      }))
                    }
                  />
                </label>
                <div className="settings-form-footer">
                  <span>
                    {formatDate(findSetting(items, BRANDING_KEY)?.updated_at)}
                  </span>
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={Boolean(savingKey)}
                  >
                    <Save size={15} />
                    {savingKey === BRANDING_KEY ? 'Saving…' : 'Save branding'}
                  </button>
                </div>
              </form>
            </section>

            <section className="settings-card threshold-card">
              <div className="settings-card-heading">
                <span className="settings-icon"><Boxes size={18} /></span>
                <div>
                  <h2>Inventory alerts</h2>
                  <p>Default low-stock level when a product has no custom threshold.</p>
                </div>
              </div>

              <form className="settings-form" onSubmit={handleSaveThreshold}>
                <label>
                  Low-stock threshold *
                  <div className="threshold-input-wrap">
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      step="1"
                      value={thresholdDraft}
                      disabled={Boolean(savingKey)}
                      onChange={(event) =>
                        setThresholdDraft(event.target.value)
                      }
                      required
                    />
                    <span>units</span>
                  </div>
                </label>
                <div className="settings-form-footer">
                  <span>
                    {formatDate(
                      findSetting(items, INVENTORY_THRESHOLD_KEY)?.updated_at
                    )}
                  </span>
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={Boolean(savingKey)}
                  >
                    <Save size={15} />
                    {savingKey === INVENTORY_THRESHOLD_KEY
                      ? 'Saving…'
                      : 'Save threshold'}
                  </button>
                </div>
              </form>
            </section>
          </div>

          <section className="settings-card other-settings-card">
            <div className="other-settings-heading">
              <div className="settings-card-heading">
                <span className="settings-icon"><SettingsIcon size={18} /></span>
                <div>
                  <h2>Other settings</h2>
                  <p>{otherSettings.length} other settings loaded from site configuration.</p>
                </div>
              </div>
              <label className="other-settings-search">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search settings..."
                  aria-label="Search other settings"
                />
              </label>
            </div>

            {otherSettings.length ? (
              <div className="other-settings-list">
                {otherSettings.map((item) => (
                  <article className="other-setting-row" key={item.setting_key}>
                    <div className="other-setting-name">
                      <strong>{item.setting_key}</strong>
                      <small>Updated {formatDate(item.updated_at)}</small>
                    </div>
                    <pre>{formatValue(item.setting_value)}</pre>
                  </article>
                ))}
              </div>
            ) : (
              <p className="settings-empty">
                <Info size={17} />
                {search
                  ? 'No other settings match your search.'
                  : 'There are no additional site settings.'}
              </p>
            )}
          </section>
        </>
      )}

      <style>{`
        .settings-page { align-content: start; gap: 14px; }
        .settings-hero {
          position: relative;
          display: flex;
          min-height: 94px;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          overflow: hidden;
          padding: 12px 24px;
          border: 1px solid #dfead6;
          border-radius: 14px;
          background:
            radial-gradient(ellipse at 76% 115%, rgba(196, 228, 158, .62), transparent 38%),
            linear-gradient(105deg, #f3f8e9 0%, #fbfff6 50%, #e5f1d7 100%);
          box-shadow: 0 3px 12px rgba(34, 76, 43, .06);
        }
        .settings-hero-copy,
        .settings-hero-actions {
          position: relative;
          z-index: 1;
        }
        .settings-hero-copy { min-width: 0; }
        .settings-hero-copy > span {
          display: block;
          margin-bottom: 3px;
          color: #345b37;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .08em;
        }
        .settings-hero-copy h2 {
          margin: 0;
          color: #173e2c;
          font-family: Georgia, "Times New Roman", serif;
          font-size: 25px;
          line-height: 1.12;
        }
        .settings-hero-copy p {
          margin: 4px 0 0;
          color: #39483c;
          font-size: 12px;
        }
        .settings-hero-actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .settings-hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 9px 13px;
          border: 1px solid #e6eee0;
          border-radius: 999px;
          background: rgba(255, 255, 255, .92);
          box-shadow: 0 3px 10px rgba(29, 65, 43, .08);
          color: #315b3b;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }
        .settings-hero-badge > span {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #18a34a;
        }
        .settings-hero-refresh {
          display: inline-flex;
          min-height: 36px;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 0 15px;
          border: 1px solid #075c32;
          border-radius: 999px;
          background: #08733d;
          box-shadow: 0 4px 10px rgba(8, 84, 45, .16);
          color: #fff;
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
        }
        .settings-hero-refresh:disabled { cursor: not-allowed; opacity: .65; }
        .settings-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.23fr) minmax(0, 1fr);
          gap: 12px;
        }
        .settings-card {
          min-width: 0;
          padding: 14px;
          background: #fff;
          border: 1px solid #e3e9e0;
          border-radius: 13px;
          box-shadow: 0 4px 14px rgba(18, 61, 43, .045);
        }
        .settings-card-heading {
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }
        .settings-icon {
          display: grid;
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          place-items: center;
          border-radius: 11px;
          background: #edf6eb;
          color: var(--brand-primary);
        }
        .settings-card-heading h2 {
          margin: 0;
          color: #23392d;
          font-size: 16px;
        }
        .settings-card-heading p {
          margin: 5px 0 0;
          color: #78857c;
          font-size: 12px;
          line-height: 1.5;
        }
        .settings-form {
          display: grid;
          gap: 9px;
          margin-top: 14px;
        }
        .settings-form label {
          display: grid;
          gap: 5px;
          color: #4e5e54;
          font-size: 11px;
          font-weight: 600;
        }
        .settings-page .settings-form input:not([type='file']) {
          box-sizing: border-box;
          width: 100%;
          min-height: 32px;
          padding: 0 10px;
          border: 1px solid #d5e0d1;
          border-radius: 8px;
          background: #fff;
          color: #26352d;
          font: inherit;
          font-size: 11px;
        }
        .settings-page .settings-form input:not([type='file']):focus,
        .settings-page .other-settings-heading input:focus {
          border-color: #397453;
          outline: 3px solid rgba(57, 116, 83, .12);
        }
        .settings-logo-picker {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          min-height: 44px;
          padding: 7px 10px;
          border: 1px dashed #cbd9c7;
          border-radius: 9px;
          background: #fafcf9;
        }
        .settings-logo-preview {
          width: 48px;
          height: 40px;
          object-fit: contain;
          padding: 3px;
          border: 1px solid #e3e9e0;
          border-radius: 7px;
          background: #fff;
        }
        .settings-gallery-button {
          position: relative;
          display: inline-flex !important;
          min-height: 32px;
          align-items: center;
          gap: 7px !important;
          padding: 0 11px;
          border: 1px solid #d5e0d1;
          border-radius: 8px;
          background: #fff;
          color: #355b43 !important;
          cursor: pointer;
          font-size: 10px !important;
        }
        .settings-gallery-button input {
          position: absolute;
          width: 1px;
          min-width: 0;
          height: 1px;
          min-height: 0;
          padding: 0;
          border: 0;
          overflow: hidden;
          background: transparent;
          color: transparent;
          font-size: 0;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          clip-path: inset(50%);
        }
        .settings-logo-picker > span {
          color: #839087;
          font-size: 10px;
        }
        .settings-form-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding-top: 1px;
        }
        .settings-form-footer > span {
          color: #839087;
          font-size: 10px;
        }
        .settings-form-footer .primary-button {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          min-height: 33px;
          padding: 0 13px;
          font-size: 11px;
        }
        .threshold-input-wrap {
          position: relative;
          max-width: 200px;
        }
        .threshold-input-wrap input { padding-right: 58px; }
        .threshold-input-wrap span {
          position: absolute;
          top: 50%;
          right: 12px;
          transform: translateY(-50%);
          color: #839087;
          font-size: 11px;
          font-weight: 500;
        }
        .settings-success {
          padding: 12px 15px;
          border: 1px solid #c9e2c7;
          border-radius: 10px;
          background: #f3faf1;
          color: #28653f;
          font-size: 12px;
        }
        .other-settings-card { padding: 0; overflow: hidden; }
        .other-settings-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 13px 18px;
          border-bottom: 1px solid #edf0eb;
        }
        .other-settings-search {
          position: relative;
          display: flex;
          width: min(220px, 100%);
          align-items: center;
          color: #315b3b;
        }
        .other-settings-search > svg {
          position: absolute;
          left: 10px;
          pointer-events: none;
        }
        .settings-page .other-settings-heading input {
          box-sizing: border-box;
          width: 100%;
          min-height: 34px;
          padding: 0 10px 0 32px;
          border: 1px solid #d5e0d1;
          border-radius: 999px;
          font: inherit;
          font-size: 11px;
        }
        .other-settings-list { display: grid; }
        .other-setting-row {
          display: grid;
          grid-template-columns: minmax(180px, 1fr) minmax(0, 2fr);
          align-items: center;
          gap: 20px;
          padding: 15px 20px;
          border-bottom: 1px solid #f0f2ee;
        }
        .other-setting-name { display: grid; gap: 5px; }
        .other-setting-name strong {
          color: #344b39;
          font-size: 12px;
          overflow-wrap: anywhere;
        }
        .other-setting-name small {
          color: #879188;
          font-size: 10px;
        }
        .other-setting-row pre {
          margin: 0;
          color: #59665b;
          font: inherit;
          font-size: 12px;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
        .settings-empty {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 0;
          padding: 12px 14px;
          border: 1px solid #dfe5eb;
          border-radius: 8px;
          background: #f8fafc;
          color: #56616b;
          font-size: 11px;
        }
        .other-settings-card > .settings-empty {
          margin: 12px 14px 14px;
        }
        @media (max-width: 760px) {
          .settings-grid { grid-template-columns: 1fr; }
          .settings-hero { padding: 14px 16px; }
        }
        @media (max-width: 520px) {
          .settings-hero {
            align-items: flex-start;
            flex-direction: column;
          }
          .settings-hero-actions { width: 100%; justify-content: space-between; }
          .settings-card { padding: 16px; }
          .other-setting-row { grid-template-columns: 1fr; gap: 10px; }
        }
      `}</style>
    </section>
  );
}
