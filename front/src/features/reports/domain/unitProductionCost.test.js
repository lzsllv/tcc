import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateUnitProductionCostCents } from './unitProductionCost.js';

test('calculates server unit cost including direct cost and labor', () => {
  assert.equal(calculateUnitProductionCostCents({
    source: 'server',
    product: { custo_direto: '20.00', tempo_producao: '1.5' },
    settings: { custoHora: 10 },
  }), 3500);
});

test('calculates workspace unit cost including ingredient and labor portions', () => {
  const offer = {
    id: 'offer-1',
    batchYield: 2,
    batchTimeMinutes: 60,
    components: [{ ingredientId: 'ingredient-1', quantity: 1, unit: 'kg', wasteBps: 0 }],
  };
  const workspace = {
    offers: [offer],
    ingredients: [{
      id: 'ingredient-1',
      purchasePriceCents: 500,
      purchaseQuantity: 1,
      purchaseUnit: 'kg',
    }],
    settings: { laborHourCents: 1000 },
  };

  assert.equal(calculateUnitProductionCostCents({
    source: 'workspace',
    product: { id: 'offer-1' },
    workspace,
  }), 750);
});
