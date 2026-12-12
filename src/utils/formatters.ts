import { ProductVariant, HydratedProductVariant, Category } from '../types/database';

/**
 * Extracts and formats accurate, readable physical measurement units
 * (e.g., 'kg', 'g', 'L', 'ml') for customer-facing and operational variant displays.
 * Prevents ambiguous packaging counts like '25 bag' or '50 bag'.
 */
export function getVariantWeightUnit(
  variant: ProductVariant | HydratedProductVariant | any,
  category?: Category | { slug?: string; name?: string } | any
): string {
  // 1. If variant has an explicitly configured physical measurement unit
  const shortCode = ('unit' in variant ? variant.unit?.short_code : undefined)?.trim().toLowerCase();
  if (shortCode && ['kg', 'g', 'l', 'ml', 'qtl', 'ton', 'oz', 'lb'].includes(shortCode)) {
    return shortCode === 'l' ? 'L' : shortCode;
  }

  // 2. Extract unit from variant_name or sku (e.g., "25kg Wholesale Bag", "15L Commercial Tin")
  const textToScan = `${variant.variant_name || ''} ${variant.sku || ''}`;
  const match = textToScan.match(/(?:^|\s|\b)(\d+(?:\.\d+)?)\s*(kg|g|l|ml|ltr|ltrs|gm|gms)\b/i);
  if (match && match[2]) {
    const rawUnit = match[2].toLowerCase();
    if (rawUnit === 'kg') return 'kg';
    if (rawUnit === 'g' || rawUnit === 'gm' || rawUnit === 'gms') return 'g';
    if (rawUnit === 'l' || rawUnit === 'ltr' || rawUnit === 'ltrs') return 'L';
    if (rawUnit === 'ml') return 'ml';
  }

  // 3. Fallback based on product category taxonomy
  const catSlug = (
    category?.slug ||
    ('category' in variant && variant.category ? variant.category.slug : '') ||
    (variant.product && 'category' in variant.product ? variant.product.category?.slug : '') ||
    ''
  ).toLowerCase();

  if (catSlug.includes('oil') || catSlug.includes('ghee') || catSlug.includes('liquid')) {
    return 'L';
  }

  if (
    catSlug.includes('rice') ||
    catSlug.includes('grain') ||
    catSlug.includes('pulse') ||
    catSlug.includes('dal') ||
    catSlug.includes('atta') ||
    catSlug.includes('flour') ||
    catSlug.includes('sugar') ||
    catSlug.includes('salt')
  ) {
    return 'kg';
  }

  // 4. If container type is specified and no weight can be detected, return container unit cleanly
  if (shortCode) {
    return shortCode;
  }

  return 'kg';
}

/**
 * Formats a clean, readable pack size label for variant pills and cards.
 * Example outputs: "25 kg", "10 kg", "50 kg", "15 L", "1 L", "5 kg".
 */
export function formatVariantPackLabel(
  variant: ProductVariant | HydratedProductVariant | any,
  category?: Category | { slug?: string; name?: string } | any
): string {
  const packSize = variant.pack_size;
  const unit = getVariantWeightUnit(variant, category);

  if (packSize && packSize > 0) {
    return `${packSize} ${unit}`;
  }

  // Fallback to variant name if pack_size is not configured
  return variant.variant_name || 'Standard Pack';
}

/**
 * Formats the full variant title with accurate weight description, keeping quantity distinct.
 * Example output: "25kg Wholesale Bag (25 kg)"
 */
export function formatVariantTitleWithWeight(
  variant: ProductVariant | HydratedProductVariant | any,
  category?: Category | { slug?: string; name?: string } | any
): string {
  const packLabel = formatVariantPackLabel(variant, category);
  const name = variant.variant_name?.trim();

  if (!name) return packLabel;
  if (name.toLowerCase().includes(packLabel.toLowerCase())) {
    return name;
  }

  return `${name} (${packLabel})`;
}

const ENUM_ACRONYMS = new Set(['POS', 'UPI', 'COD', 'GST', 'NEFT', 'RTGS', 'B2B', 'QC', 'RTO', 'AWB']);
/** Turns enum values like `CREDIT_ACCOUNT` into readable labels ("Credit account"). */
export function enumLabel(value?: string | null): string {
  if (!value) return '';
  return value
    .split('_')
    .map((w, i) => (ENUM_ACRONYMS.has(w) ? w : i === 0 ? w.charAt(0) + w.slice(1).toLowerCase() : w.toLowerCase()))
    .join(' ');
}
