import { Router } from 'express';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import Order from './orders.model.js';
import Address from '../addresses/addresses.model.js';
import Cart from '../cart/cart.model.js';
import Product from '../products/products.model.js';
import Coupon from '../coupons/coupons.model.js';
import Offer from '../offers/offers.model.js';
import TrackingEvent from '../tracking/tracking.model.js';
import Notification from '../notifications/notifications.model.js';
import { asyncHandler, httpError } from '../../utils/http.js';
import { recordInventoryMovement } from '../../services/inventory-audit.js';
import { canTransitionOrder } from '../../domain/order-lifecycle.js';

const router = Router();
router.use(authenticate);
const wrap = asyncHandler;

router.post('/', wrap(async (req, res) => {
  const { addressId, paymentMethod = 'razorpay', couponCode } = req.body || {};
  if (!['razorpay', 'cod'].includes(paymentMethod)) throw httpError('Unsupported payment method');
  const address = await Address.findOne({ _id: addressId, user: req.user._id });
  if (!address) throw httpError('Valid delivery address required');
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
  if (!cart?.items.length) throw httpError('Your cart is empty');

  const session = await mongoose.startSession();
  let createdOrder;
  const pendingInventoryMovements = [];
  try {
    await session.withTransaction(async () => {
      let subtotal = 0;
      const lines = [];
      const offerItems = [];
      for (const item of cart.items) {
        const product = item.product;
        if (!product || !product.isActive) throw httpError('A product in your cart is unavailable', 409);
        const variant = item.variantId ? product.variants.id(item.variantId) : null;
        if (item.variantId && !variant) throw httpError('Selected product variant is unavailable', 409);
        const now = new Date();
        const saleIsActive = !variant && product.salePrice !== null && product.salePrice !== undefined && (!product.saleStartsAt || product.saleStartsAt <= now) && (!product.saleEndsAt || product.saleEndsAt >= now);
        const price = variant?.price ?? (saleIsActive ? Math.min(product.price, product.salePrice) : product.price);
        const lineTotal = price * item.quantity;
        subtotal += lineTotal;
        offerItems.push({ productId: product._id, categoryId: product.category, lineTotal });
        lines.push({ product: product._id, variantId: item.variantId, name: product.name, sku: variant?.sku || product.sku || '', image: product.images?.find(image => image.isPrimary)?.url || product.images?.[0]?.url || '', quantity: item.quantity, unitPrice: price, lineTotal });

        // Atomic stock decrement inside the same transaction prevents overselling.
        let updated;
        if (variant) {
          updated = await Product.findOneAndUpdate(
            { _id: product._id, isActive: true, variants: { $elemMatch: { _id: variant._id, stock: { $gte: item.quantity } } } },
            { $inc: { 'variants.$[variant].stock': -item.quantity } },
            { new: true, session, arrayFilters: [{ 'variant._id': variant._id }] }
          );
        } else {
          updated = await Product.findOneAndUpdate(
            { _id: product._id, isActive: true, stock: { $gte: item.quantity } },
            { $inc: { stock: -item.quantity } }, { new: true, session }
          );
        }
        if (!updated) throw httpError(`${product.name} is out of stock for the requested quantity`, 409);
        const stockBefore = variant ? variant.stock : product.stock;
        pendingInventoryMovements.push({ product: product._id, variantId: variant?._id || null, type: 'order_deduction', quantityDelta: -item.quantity, stockBefore, stockAfter: stockBefore - item.quantity, reason: 'Stock deducted for order', performedBy: req.user._id });
      }

      let offerDiscount = 0;
      let offerSnapshot = null;
      const nowForOffers = new Date();
      const activeOffers = await Offer.find({ isActive: true, startsAt: { $lte: nowForOffers }, endsAt: { $gte: nowForOffers } }).sort({ priority: -1 }).session(session);
      for (const offer of activeOffers) {
        if (subtotal < offer.minimumOrderAmount) continue;
        const eligible = offerItems.filter(item => offer.appliesTo === 'all' || (offer.appliesTo === 'products' && offer.products.some(id => id.equals(item.productId))) || (offer.appliesTo === 'categories' && offer.categories.some(id => id.equals(item.categoryId))));
        const eligibleAmount = eligible.reduce((sum, item) => sum + item.lineTotal, 0);
        if (!eligibleAmount) continue;
        let candidate = offer.type === 'percentage' ? eligibleAmount * offer.value / 100 : offer.value;
        if (offer.maxDiscount !== null) candidate = Math.min(candidate, offer.maxDiscount);
        candidate = Math.min(eligibleAmount, Math.round(candidate * 100) / 100);
        if (candidate > offerDiscount) { offerDiscount = candidate; offerSnapshot = { title: offer.title, offerId: offer._id }; }
      }
      let couponDiscount = 0;
      let couponSnapshot = null;
      if (couponCode) {
        const coupon = await Coupon.findOne({ code: String(couponCode).trim().toUpperCase(), isActive: true }).session(session);
        const now = new Date();
        if (!coupon || coupon.startsAt > now || (coupon.endsAt && coupon.endsAt < now)) throw httpError('Coupon invalid or expired');
        if (subtotal - offerDiscount < coupon.minOrderAmount) throw httpError('Minimum order amount not reached');
        if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) throw httpError('Coupon usage limit reached');
        const prior = coupon.usedBy.find(entry => entry.user.equals(req.user._id));
        if (prior && prior.count >= coupon.perUserLimit) throw httpError('Coupon usage limit reached for your account');
        const couponEligible = offerItems.filter(item => (!coupon.applicableProducts.length && !coupon.applicableCategories.length) || coupon.applicableProducts.some(id => id.equals(item.productId)) || coupon.applicableCategories.some(id => id.equals(item.categoryId)));
        const couponEligibleAmount = couponEligible.reduce((sum, item) => sum + item.lineTotal, 0);
        if (!couponEligibleAmount) throw httpError('This coupon does not apply to products in your cart');
        couponDiscount = coupon.type === 'percentage' ? couponEligibleAmount * coupon.value / 100 : coupon.value;
        if (coupon.maxDiscount !== null) couponDiscount = Math.min(couponDiscount, coupon.maxDiscount);
        couponDiscount = Math.min(couponEligibleAmount, subtotal - offerDiscount, Math.round(couponDiscount * 100) / 100);
        couponSnapshot = { code: coupon.code, couponId: coupon._id };
        coupon.usedCount += 1;
        if (prior) prior.count += 1; else coupon.usedBy.push({ user: req.user._id, count: 1 });
        await coupon.save({ session });
      }

      const discount = offerDiscount + couponDiscount;
      const shippingFee = subtotal - discount >= 999 ? 0 : 79;
      const total = Math.max(0, subtotal - discount + shippingFee);
      [createdOrder] = await Order.create([{
        orderNumber: `SL-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        user: req.user._id, items: lines, shippingAddress: address.toObject(), subtotal, discount,
        shippingFee, total, coupon: couponSnapshot, offer: offerSnapshot, paymentMethod,
        paymentStatus: 'pending', orderStatus: 'placed'
      }], { session });
      for (const movement of pendingInventoryMovements) await recordInventoryMovement({ ...movement, reference: createdOrder._id, session });
      await TrackingEvent.create([{ order: createdOrder._id, status: 'placed', description: 'Order placed successfully', updatedBy: req.user._id }], { session });
      await Notification.create([{ user: req.user._id, title: 'Order placed', message: `Your order ${createdOrder.orderNumber} has been placed.`, type: 'order', link: `/account/orders/${createdOrder._id}` }], { session });
      await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } }, { session });
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json({ success: true, data: { order: createdOrder } });
}));

router.get('/mine', wrap(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, data: { orders } });
}));

router.get('/', authorize('admin'), wrap(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 20);
  const filter = {};
  if (req.query.status) filter.orderStatus = req.query.status;
  const [orders, total] = await Promise.all([
    Order.find(filter).populate('user', 'name email phone').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter)
  ]);
  res.json({ success: true, data: { orders, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } } });
}));

router.patch('/:id/payment-status', authorize('admin'), wrap(async (req, res) => {
  if (req.body.paymentStatus !== 'paid') throw httpError('Only recording a received COD payment is supported here');
  const order = await Order.findById(req.params.id);
  if (!order) throw httpError('Order not found', 404);
  if (order.paymentMethod !== 'cod') throw httpError('Online payment status is confirmed by the payment gateway', 409);
  if (order.paymentStatus === 'paid') return res.json({ success: true, data: { order } });
  order.paymentStatus = 'paid';
  await order.save();
  await Notification.create({ user: order.user, title: 'Cash payment received', message: `Cash payment for order ${order.orderNumber} has been recorded.`, type: 'payment', link: `/account/orders/${order._id}` });
  res.json({ success: true, data: { order } });
}));

router.get('/:id', wrap(async (req, res) => {
  const filter = mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : { orderNumber: req.params.id };
  if (req.user.role !== 'admin') filter.user = req.user._id;
  const order = await Order.findOne(filter);
  if (!order) throw httpError('Order not found', 404);
  res.json({ success: true, data: { order } });
}));

router.patch('/:id/status', authorize('admin'), wrap(async (req, res) => {
  const allowed = ['confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'return_requested'];
  if (!allowed.includes(req.body.orderStatus)) throw httpError('Invalid order status');
  const order = await Order.findById(req.params.id);
  if (!order) throw httpError('Order not found', 404);
  if (!canTransitionOrder(order.orderStatus, req.body.orderStatus)) throw httpError(`Invalid order transition: ${order.orderStatus} to ${req.body.orderStatus}`, 409);
  order.orderStatus = req.body.orderStatus;
  if (req.body.trackingNumber !== undefined) order.trackingNumber = req.body.trackingNumber;
  if (req.body.carrier !== undefined) order.carrier = req.body.carrier;
  if (order.orderStatus === 'delivered') order.deliveredAt = new Date();
  await order.save();
  await TrackingEvent.create({ order: order._id, status: order.orderStatus, description: req.body.description || '', location: req.body.location || '', updatedBy: req.user._id });
  await Notification.create({ user: order.user, title: 'Order status updated', message: `Your order ${order.orderNumber} is now ${order.orderStatus.replaceAll('_', ' ')}.`, type: 'order', link: `/account/orders/${order._id}` });
  res.json({ success: true, data: { order } });
}));

router.post('/:id/approve-return', authorize('admin'), wrap(async (req, res) => {
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      order = await Order.findOne({ _id: req.params.id, orderStatus: 'return_requested' }).session(session);
      if (!order) throw httpError('Return request not found', 404);
      order.orderStatus = 'returned';
      order.notes = `${order.notes || ''}\nReturn approved: ${String(req.body.note || 'Return approved').slice(0, 250)}`.trim();
      await order.save({ session });
      for (const item of order.items) {
        const product = await Product.findById(item.product).session(session);
        if (!product) continue;
        if (item.variantId) {
          const variant = product.variants.id(item.variantId); if (!variant) continue;
          const before = variant.stock; variant.stock += item.quantity; await product.save({ session });
          await recordInventoryMovement({ product: product._id, variantId: variant._id, type: 'return_restock', quantityDelta: item.quantity, stockBefore: before, stockAfter: variant.stock, reason: 'Approved customer return restocked', reference: order._id, performedBy: req.user._id, session });
        } else {
          const before = product.stock; product.stock += item.quantity; await product.save({ session });
          await recordInventoryMovement({ product: product._id, type: 'return_restock', quantityDelta: item.quantity, stockBefore: before, stockAfter: product.stock, reason: 'Approved customer return restocked', reference: order._id, performedBy: req.user._id, session });
        }
      }
      await TrackingEvent.create([{ order: order._id, status: 'returned', description: 'Return approved and items restocked', updatedBy: req.user._id }], { session });
    });
  } finally { await session.endSession(); }
  await Notification.create({ user: order.user, title: 'Return approved', message: `Your return for order ${order.orderNumber} has been approved.`, type: 'order', link: `/account/orders/${order._id}` });
  res.json({ success: true, data: { order } });
}));

router.post('/:id/return', wrap(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw httpError('Order not found', 404);
  if (order.orderStatus !== 'delivered') throw httpError('Only delivered orders can be returned', 409);
  const deliveredAt = order.deliveredAt || order.updatedAt;
  if (Date.now() - new Date(deliveredAt).getTime() > 7 * 24 * 60 * 60 * 1000) throw httpError('The 7-day return window has expired', 409);
  order.orderStatus = 'return_requested';
  order.notes = `${order.notes || ''}\nReturn request: ${String(req.body.reason || 'Customer requested return').slice(0, 300)}`.trim();
  await order.save();
  await TrackingEvent.create({ order: order._id, status: 'return_requested', description: String(req.body.reason || 'Customer requested return').slice(0, 300), updatedBy: req.user._id });
  await Notification.create({ user: order.user, title: 'Return request received', message: `Your return request for order ${order.orderNumber} has been submitted.`, type: 'order', link: `/account/orders/${order._id}` });
  res.json({ success: true, data: { order } });
}));

router.post('/:id/cancel', wrap(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw httpError('Order not found', 404);
  if (!['placed', 'confirmed'].includes(order.orderStatus)) throw httpError('This order can no longer be cancelled online', 409);
  if (order.paymentStatus === 'paid') throw httpError('Paid order cancellation requires admin refund processing', 409);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const reason = String(req.body.reason || 'Customer requested cancellation').slice(0, 300);
      const changed = await Order.updateOne({ _id: order._id, orderStatus: { $in: ['placed', 'confirmed'] }, paymentStatus: { $ne: 'paid' } }, { $set: { orderStatus: 'cancelled', cancelReason: reason } }, { session });
      if (changed.modifiedCount !== 1) throw httpError('Order can no longer be cancelled', 409);
      for (const item of order.items) {
        const product = await Product.findById(item.product).session(session);
        if (!product) continue;
        if (item.variantId) {
          const variant = product.variants.id(item.variantId); if (!variant) continue;
          const before = variant.stock; variant.stock += item.quantity; await product.save({ session });
          await recordInventoryMovement({ product: product._id, variantId: variant._id, type: 'order_restock', quantityDelta: item.quantity, stockBefore: before, stockAfter: variant.stock, reason: 'Stock restored after order cancellation', reference: order._id, performedBy: req.user._id, session });
        } else {
          const before = product.stock; product.stock += item.quantity; await product.save({ session });
          await recordInventoryMovement({ product: product._id, type: 'order_restock', quantityDelta: item.quantity, stockBefore: before, stockAfter: product.stock, reason: 'Stock restored after order cancellation', reference: order._id, performedBy: req.user._id, session });
        }
      }
      await TrackingEvent.create([{ order: order._id, status: 'cancelled', description: reason, updatedBy: req.user._id }], { session });
      if (order.coupon?.couponId) {
        await Coupon.updateOne({ _id: order.coupon.couponId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1, 'usedBy.$[entry].count': -1 } }, { session, arrayFilters: [{ 'entry.user': req.user._id, 'entry.count': { $gt: 0 } }] });
      }
    });
    order.orderStatus = 'cancelled';
    order.cancelReason = String(req.body.reason || 'Customer requested cancellation').slice(0, 300);
  } finally { await session.endSession(); }
  res.json({ success: true, data: { order } });
}));

export default router;
