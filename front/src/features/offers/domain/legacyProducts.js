const LEGACY_PRODUCT_PREFIX = 'legacy-product-';
const LEGACY_COST_PREFIX = 'legacy-cost-';

export function legacyProductOfferId(productId) {
  const id = String(productId);
  if (!/^\d+$/.test(id)) throw new TypeError('Identificador de produto do servidor inválido.');
  const offerId = `${LEGACY_PRODUCT_PREFIX}${id}`;
  if (offerId.length > 36) throw new RangeError('Identificador de produto do servidor excede o limite.');
  return offerId;
}

export function legacyCostIngredientId(productId) {
  const id = String(productId);
  if (!/^\d+$/.test(id)) throw new TypeError('Identificador de produto do servidor inválido.');
  const ingredientId = `${LEGACY_COST_PREFIX}${id}`;
  if (ingredientId.length > 36) throw new RangeError('Identificador de produto do servidor excede o limite.');
  return ingredientId;
}

export function legacyProductIdFromOfferId(offerId) {
  const match = /^legacy-product-(\d+)$/.exec(String(offerId));
  return match?.[1] ?? null;
}
