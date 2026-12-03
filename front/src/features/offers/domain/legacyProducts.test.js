import test from 'node:test';
import assert from 'node:assert/strict';
import {
  legacyCostIngredientId,
  legacyProductIdFromOfferId,
  legacyProductOfferId,
} from './legacyProducts.js';

test('creates stable, bounded identifiers for legacy product fichas and costs', () => {
  assert.equal(legacyProductOfferId(24), 'legacy-product-24');
  assert.equal(legacyCostIngredientId(24), 'legacy-cost-24');
  assert.equal(legacyProductIdFromOfferId('legacy-product-24'), '24');
  assert.equal(legacyProductIdFromOfferId('offer-24'), null);
});

test('rejects invalid legacy product identifiers', () => {
  assert.throws(() => legacyProductOfferId('product-a'), TypeError);
});
