import InventoryMovement from '../modules/inventory/inventory-movement.model.js';

export async function recordInventoryMovement({ product, variantId = null, type, quantityDelta, stockBefore, stockAfter, reason, reference = null, performedBy = null, session = null }) {
  const [movement] = await InventoryMovement.create([{
    product, variantId, type, quantityDelta, stockBefore, stockAfter,
    reason: String(reason).slice(0, 300), reference, performedBy
  }], session ? { session } : undefined);
  return movement;
}
