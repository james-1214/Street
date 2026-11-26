import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransitionOrder, nextOrderStatuses } from '../src/domain/order-lifecycle.js';

test('allows the expected forward order workflow', () => {
  assert.equal(canTransitionOrder('pending', 'confirmed'), true);
  assert.equal(canTransitionOrder('confirmed', 'processing'), true);
  assert.equal(canTransitionOrder('processing', 'shipped'), true);
  assert.equal(canTransitionOrder('shipped', 'delivered'), true);
});

test('allows cancellation before shipment only', () => {
  assert.equal(canTransitionOrder('pending', 'cancelled'), true);
  assert.equal(canTransitionOrder('confirmed', 'cancelled'), true);
  assert.equal(canTransitionOrder('processing', 'cancelled'), true);
  assert.equal(canTransitionOrder('shipped', 'cancelled'), false);
});

test('prevents reopening closed orders and skipping steps', () => {
  assert.equal(canTransitionOrder('delivered', 'cancelled'), false);
  assert.equal(canTransitionOrder('cancelled', 'confirmed'), false);
  assert.equal(canTransitionOrder('pending', 'shipped'), false);
  assert.deepEqual(nextOrderStatuses('delivered'), []);
  assert.deepEqual(nextOrderStatuses('unknown'), []);
});
