import { useState } from 'react';
import '../styles/notification-reference-details.css';

const sensitiveFieldPattern =
  /password|secret|token|authorization|card_number|cvv|cvc|raw_response|gateway_response/i;

function formatLabel(value) {
  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatValue(value, fieldName) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (
    typeof value === 'string' &&
    /(_at|_date)$/i.test(fieldName) &&
    value
  ) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString();
    }
  }

  return String(value);
}

const relatedRecordFields = {
  order_id: 'order',
  customer_id: 'customer',
  vendor_id: 'vendor',
  product_id: 'product',
  category_id: 'category',
  product_variant_id: 'product_variant',
  variant_id: 'product_variant',
};

const relatedRecordNames = {
  order: ['order_number', 'order_code', 'display_id'],
  customer: ['full_name', 'name', 'email'],
  vendor: ['business_name', 'legal_name', 'name'],
  product: ['name', 'title'],
  category: ['name', 'title'],
  product_variant: ['name', 'sku'],
};

const imageFieldPattern = /(image|photo|thumbnail|picture)/i;
const imagePathPattern = /\.(avif|gif|jpe?g|png|svg|webp)([?#].*)?$/i;

function isImageField(fieldName, value) {
  if (imageFieldPattern.test(fieldName)) return true;

  return (
    typeof value === 'string' &&
    /^(file_path|path|storage_path)$/i.test(fieldName) &&
    imagePathPattern.test(value)
  );
}

function NotificationImage({ src, alt }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="notification-reference-image-unavailable">
        Image unavailable
      </span>
    );
  }

  return (
    <img
      className="notification-reference-image"
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function relatedRecordLabel(record, fieldName) {
  const relationName = relatedRecordFields[fieldName];
  const relatedRecord = record?.related?.[relationName];

  if (!relatedRecord) return null;

  for (const field of relatedRecordNames[relationName] || []) {
    const value = relatedRecord[field];
    if (value !== null && value !== undefined && value !== '') {
      return String(value);
    }
  }

  return null;
}

function ProductVariantSummary({ record }) {
  const product = record?.related?.product || {};
  const vendor =
    product.related?.vendor || record?.related?.vendor || {};
  const category =
    product.related?.category || record?.related?.category || {};
  const fields = [
    ['Product', product.name || product.title],
    [
      'Vendor',
      vendor.business_name || vendor.legal_name || vendor.name,
    ],
    ['Category', category.name || category.title],
    ['Variant', record.name || record.title],
    ['SKU', record.sku],
    ['Price', record.price],
    ['Stock quantity', record.stock_quantity],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '');
  const images = (product.product_images || [])
    .map((image) => image?.image_url)
    .filter((imageUrl) => typeof imageUrl === 'string' && imageUrl)
    .slice(0, 4);

  return (
    <>
      {fields.length > 0 && (
        <dl className="notification-variant-summary">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{formatValue(value, label)}</dd>
            </div>
          ))}
        </dl>
      )}
      {images.length > 0 && (
        <div className="notification-variant-images">
          <span>Product images</span>
          <div>
            {images.map((image, index) => (
              <NotificationImage
                key={`${image}-${index}`}
                src={image}
                alt={`${product.name || 'Product'} image ${index + 1}`}
              />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function RecordFields({ record, depth = 0 }) {
  const entries = Object.entries(record || {}).filter(
    ([key, value]) =>
      value !== null &&
      value !== undefined &&
      value !== '' &&
      key !== 'id' &&
      (!key.endsWith('_id') || relatedRecordLabel(record, key)) &&
      !sensitiveFieldPattern.test(key)
  );

  if (!entries.length) return null;

  return (
    <dl className={depth ? 'notification-reference-nested' : undefined}>
      {entries.map(([key, value]) => {
        const isObject = value && typeof value === 'object';
        const isRelatedRecords = key === 'related' && !Array.isArray(value);
        const isForeignKey = key.endsWith('_id');
        const imageAlt =
          record.alt_text ||
          record.name ||
          record.product_name ||
          'Product image';

        return (
          <div
            className={isRelatedRecords ? 'notification-reference-related' : ''}
            key={key}
          >
            <dt>{formatLabel(isForeignKey ? key.slice(0, -3) : key)}</dt>
            <dd>
              {isForeignKey ? (
                relatedRecordLabel(record, key)
              ) : isImageField(key, value) && typeof value === 'string' ? (
                <NotificationImage src={value} alt={imageAlt} />
              ) : Array.isArray(value) ? (
                <ul>
                  {value.map((item, index) => (
                    <li key={`${key}-${index}`}>
                      {item && typeof item === 'object' ? (
                        <RecordFields record={item} depth={depth + 1} />
                      ) : isImageField(key, item) ? (
                        <NotificationImage src={item} alt={imageAlt} />
                      ) : (
                        formatValue(item, key)
                      )}
                    </li>
                  ))}
                </ul>
              ) : isObject ? (
                <RecordFields record={value} depth={depth + 1} />
              ) : (
                formatValue(value, key)
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function NotificationReferenceDetails({
  record,
  referenceType,
}) {
  if (!record) return null;

  const isProductVariant = [
    'product_variant',
    'product_variants',
  ].includes(String(referenceType || '').toLowerCase());

  return (
    <section className="notification-reference-details">
      <h2>{formatLabel(referenceType || 'record')} details</h2>
      {isProductVariant ? (
        <>
          <ProductVariantSummary record={record} />
          <details className="notification-reference-all-fields">
            <summary>All record fields</summary>
            <RecordFields record={record} />
          </details>
        </>
      ) : (
        <RecordFields record={record} />
      )}
    </section>
  );
}
