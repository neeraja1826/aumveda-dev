export const PRODUCT_PASTEL_PALETTES = [
  { bg: '#FCEEEF', border: '#EED0D3', icon: '#A13A58' }, // Blush Rose
  { bg: '#EFF7E8', border: '#D0E2C4', icon: '#2B5B32' }, // Soft Sage
  { bg: '#F4ECFA', border: '#DDD0EE', icon: '#5E3888' }, // Lavender
  { bg: '#FDF3E1', border: '#EDD6B4', icon: '#7E5119' }, // Warm Amber
  { bg: '#FCEEEB', border: '#EDD1CB', icon: '#944335' }, // Blush Peach
  { bg: '#EDF6E9', border: '#CCE1C5', icon: '#22592E' }, // Mint Sage
  { bg: '#E4F4F6', border: '#B9DDE2', icon: '#145D63' }, // Aqua Mint
  { bg: '#FEF5DA', border: '#ECD597', icon: '#7A520B' }, // Butter Cream
  { bg: '#E9F0FC', border: '#C1D4ED', icon: '#274D86' }, // Soft Sky
  { bg: '#F3EFE4', border: '#D9CEB7', icon: '#554D27' }, // Warm Oat
];

const assignedPastels = new Map();
let lastPickedBg = null;

export function getProductPastelTheme(product, index = null) {
  const key =
    product?.id != null
      ? `id:${product.id}`
      : product?.slug
        ? `slug:${product.slug}`
        : product?.name
          ? `name:${product.name}`
          : index != null
            ? `idx:${index}`
            : null;

  if (key && assignedPastels.has(key)) {
    return assignedPastels.get(key);
  }

  const candidates = PRODUCT_PASTEL_PALETTES.filter(
    (entry) => entry.bg !== lastPickedBg
  );
  const pool =
    candidates.length > 0 ? candidates : PRODUCT_PASTEL_PALETTES;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  lastPickedBg = picked.bg;

  if (key) {
    assignedPastels.set(key, picked);
  }

  return picked;
}
