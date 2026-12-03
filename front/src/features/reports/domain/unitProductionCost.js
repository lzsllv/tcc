import { calculateOfferVariableCost } from '../../offers/domain/offers.js';

export function calculateUnitProductionCostCents({ product, source, workspace, settings = {} }) {
  if (source === 'server') {
    const directCost = Number(product.custo_direto);
    const productionTime = Number(product.tempo_producao);
    const hourlyCost = Number(settings.custoHora);
    if (![directCost, productionTime, hourlyCost].every(Number.isFinite)
      || directCost < 0 || productionTime < 0 || hourlyCost < 0) return null;
    return Math.round(directCost * 100) + Math.round(productionTime * hourlyCost * 100);
  }

  const offer = workspace?.offers?.find(item => item.id === product.id);
  if (!offer) return null;
  const ingredientsById = Object.fromEntries((workspace.ingredients ?? []).map(item => [item.id, item]));
  try {
    return calculateOfferVariableCost(offer, ingredientsById, workspace.settings?.laborHourCents ?? 0).unitCostCents;
  } catch {
    return null;
  }
}
