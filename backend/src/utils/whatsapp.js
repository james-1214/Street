export function createWhatsAppOrderUrl(phone, order) {
  if (!phone) return null;
  const lines = [
    'Hello! I would like to confirm my StreetRage order.',
    `Order: ${order.orderNumber}`,
    ...order.items.map(item => `${item.name} x ${item.quantity} — ₹${item.lineTotal}`),
    `Total: ₹${order.total}`,
    `Customer: ${order.customer.name}`,
    `Phone: ${order.customer.phone}`,
    `Address: ${order.shippingAddress}`,
    'Please confirm availability and delivery details.'
  ];
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
