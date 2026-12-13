function toMilliGrams(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.round(num * 1000) : 0;
}

function formatGrams(milliGrams) {
  return (milliGrams / 1000).toFixed(3);
}

/**
 * Check if a product with the given ID is already in the list.
 */
export function hasProductWithId(products, productId) {
  return products.some((item) => Number(item.id) === Number(productId));
}

/**
 * Check if a product with the given publicCode is already in the list.
 */
export function hasProductWithCode(products, publicCode) {
  const target = String(publicCode || '').trim();
  if (!target) {
    return false;
  }
  return products.some((item) => String(item.publicCode || '') === target);
}

/**
 * Remove one product from the list by its ID.
 */
export function removeProductById(products, productId) {
  return products.filter((item) => Number(item.id) !== Number(productId));
}

/**
 * Calculate total gross weight and net weight separately for gold and silver,
 * formatted to 3 decimal places.
 */
export function calculateMetalTotals(products) {
  const totals = {
    gold: { grossMg: 0, netMg: 0, count: 0 },
    silver: { grossMg: 0, netMg: 0, count: 0 },
  };

  for (const item of products) {
    const metal = String(item?.metal || '').toLowerCase();
    if (metal === 'gold' || metal === 'silver') {
      totals[metal].grossMg += toMilliGrams(item.grossWeight);
      totals[metal].netMg += toMilliGrams(item.netWeight);
      totals[metal].count += 1;
    }
  }

  return {
    gold: {
      count: totals.gold.count,
      grossWeight: formatGrams(totals.gold.grossMg),
      netWeight: formatGrams(totals.gold.netMg),
    },
    silver: {
      count: totals.silver.count,
      grossWeight: formatGrams(totals.silver.grossMg),
      netWeight: formatGrams(totals.silver.netMg),
    },
  };
}
