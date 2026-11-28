import {
  Leaf,
  Package,
  Flower2,
  Coffee,
  ShoppingBag,
} from 'lucide-react';

export function AyurvedicLeafDoodle({ size = 32, color = 'var(--brand-primary)', opacity = 1, className = '' }) {
  return (
    <Leaf
      size={size}
      color={color}
      strokeWidth={1.75}
      className={className}
      style={{ opacity, display: 'inline-block', verticalAlign: 'middle' }}
      aria-hidden="true"
    />
  );
}

export function MortarPestleDoodle({ size = 32, color = 'var(--brand-primary)', opacity = 1, className = '' }) {
  return (
    <Package
      size={size}
      color={color}
      strokeWidth={1.75}
      className={className}
      style={{ opacity, display: 'inline-block', verticalAlign: 'middle' }}
      aria-hidden="true"
    />
  );
}

export function LotusFlowerDoodle({ size = 32, color = 'var(--brand-primary)', opacity = 1, className = '' }) {
  return (
    <Flower2
      size={size}
      color={color}
      strokeWidth={1.75}
      className={className}
      style={{ opacity, display: 'inline-block', verticalAlign: 'middle' }}
      aria-hidden="true"
    />
  );
}

export function TeaCupDoodle({ size = 32, color = 'var(--brand-primary)', opacity = 1, className = '' }) {
  return (
    <Coffee
      size={size}
      color={color}
      strokeWidth={1.75}
      className={className}
      style={{ opacity, display: 'inline-block', verticalAlign: 'middle' }}
      aria-hidden="true"
    />
  );
}

export function BottleTonicDoodle({ size = 32, color = 'var(--brand-primary)', opacity = 1, className = '' }) {
  return (
    <ShoppingBag
      size={size}
      color={color}
      strokeWidth={1.75}
      className={className}
      style={{ opacity, display: 'inline-block', verticalAlign: 'middle' }}
      aria-hidden="true"
    />
  );
}

export function AyurvedicHeroBanner({
  eyebrow = 'AUMVEDA AYURVEDIC CONSOLE',
  title,
  badgeText = 'Holistic Care',
  children,
}) {
  return (
    <div className="aumveda-hero-banner">
      <div className="aumveda-hero-content">
        {eyebrow && <span className="aumveda-hero-eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>

      <div className="aumveda-hero-aside">
        {badgeText && (
          <div className="aumveda-hero-badge">
            <span className="aumveda-pulse-dot" />
            <span>{badgeText}</span>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function AyurvedicEmptyState({
  doodle = 'leaf',
  title = 'No Records Found',
  description = 'No active records or matching entries are currently available.',
  children,
}) {
  const emptyIcons = {
    leaf: <Leaf size={32} strokeWidth={1.7} color="#2e6d4b" aria-hidden="true" />,
    mortar: <Package size={32} strokeWidth={1.7} color="#2e6d4b" aria-hidden="true" />,
    flower: <Flower2 size={32} strokeWidth={1.7} color="#2e6d4b" aria-hidden="true" />,
    tea: <Coffee size={32} strokeWidth={1.7} color="#2e6d4b" aria-hidden="true" />,
    tonic: <ShoppingBag size={32} strokeWidth={1.7} color="#2e6d4b" aria-hidden="true" />,
  };

  return (
    <div className="aumveda-empty-state">
      <div className="aumveda-empty-icon-wrap">
        {emptyIcons[doodle] || emptyIcons.leaf}
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {children && <div className="aumveda-empty-actions">{children}</div>}
    </div>
  );
}

