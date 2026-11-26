export const ORDER_STATUSES = Object.freeze([
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'
]);

const transitions = Object.freeze({
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
});

export function canTransitionOrder(from, to) {
  return Boolean(transitions[from]?.includes(to));
}

export function nextOrderStatuses(from) {
  return transitions[from] ?? [];
}
