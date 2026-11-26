import test from 'node:test';
import assert from 'node:assert/strict';
import { createWhatsAppOrderUrl } from '../src/utils/whatsapp.js';

test('WhatsApp order URL contains encoded order details', () => {
  const order = {
    orderNumber: 'SL-123',
    items: [{ name: 'Blue Shirt', quantity: 2, lineTotal: 1000 }],
    total: 1000,
    customer: { name: 'Asha', phone: '9876543210' },
    shippingAddress: 'Bengaluru, Karnataka'
  };
  const url = createWhatsAppOrderUrl('919999999999', order);
  assert.ok(url.startsWith('https://wa.me/919999999999?text='));
  assert.ok(decodeURIComponent(url).includes('SL-123'));
  assert.ok(decodeURIComponent(url).includes('Blue Shirt'));
});

test('WhatsApp URL is omitted when admin number is not configured', () => {
  assert.equal(createWhatsAppOrderUrl(undefined, {}), null);
});
