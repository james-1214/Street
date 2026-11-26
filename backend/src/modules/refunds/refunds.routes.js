import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import Refund from './refunds.model.js';
import Order from '../orders/orders.model.js';
import Payment from '../payments/payments.model.js';
import Notification from '../notifications/notifications.model.js';
import { createGatewayRefund } from '../../config/razorpay.js';
import { asyncHandler, httpError } from '../../utils/http.js';

const router = Router();
const wrap = asyncHandler;
router.use(authenticate);

router.get('/mine', wrap(async (req, res) => {
  const refunds = await Refund.find({ user: req.user._id }).populate('order', 'orderNumber total').sort({ createdAt: -1 });
  res.json({ success: true, data: { refunds } });
}));

router.get('/admin', authorize('admin'), wrap(async (_req, res) => {
  const refunds = await Refund.find().populate('order', 'orderNumber total paymentStatus').populate('user', 'name email').sort({ createdAt: -1 }).limit(200);
  res.json({ success: true, data: { refunds } });
}));

router.post('/orders/:orderId/request', wrap(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.orderId, user: req.user._id });
  if (!order) throw httpError('Order not found', 404);
  if (!['return_requested', 'returned', 'cancelled'].includes(order.orderStatus)) throw httpError('A refund can only be requested for a cancelled or approved return order', 409);
  if (!['paid', 'partially_refunded'].includes(order.paymentStatus)) throw httpError('This order has no captured online payment to refund', 409);
  const amount = Number(req.body.amount ?? (order.total));
  if (!Number.isFinite(amount) || amount <= 0) throw httpError('A valid refund amount is required');
  const existing = await Refund.aggregate([{ $match: { order: order._id, status: { $in: ['requested','processing','processed'] } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
  const alreadyRefundedOrPending = existing[0]?.total || 0;
  if (amount + alreadyRefundedOrPending > order.total + 0.001) throw httpError('Requested refunds exceed the order total', 409);
  const payment = order.paymentMethod === 'razorpay' ? await Payment.findOne({ order: order._id, status: 'captured' }).sort({ createdAt: -1 }) : null;
  if (order.paymentMethod === 'razorpay' && !payment) throw httpError('Captured payment record not found', 409);
  const refund = await Refund.create({ order: order._id, payment: payment?._id || null, user: req.user._id, amount, reason: String(req.body.reason || 'Customer refund request').slice(0, 500) });
  res.status(201).json({ success: true, data: { refund } });
}));

router.post('/:refundId/mark-manual-refund-paid', authorize('admin'), wrap(async (req, res) => {
  const refund = await Refund.findOne({ _id: req.params.refundId, status: 'requested', payment: null });
  if (!refund) throw httpError('Pending manual refund request not found', 404);
  const order = await Order.findById(refund.order);
  if (!order || order.paymentMethod !== 'cod' || order.paymentStatus !== 'paid') throw httpError('This is not a paid COD order', 409);
  refund.status = 'processed';
  refund.gatewayStatus = 'manual_paid';
  refund.processedBy = req.user._id;
  refund.processedAt = new Date();
  await refund.save();
  await updateOrderRefundState(order._id);
  await Notification.create({ user: refund.user, title: 'Refund marked as paid', message: `Manual refund of ₹${refund.amount.toFixed(2)} for order ${order.orderNumber} has been recorded.`, type: 'payment', link: `/account/orders/${order._id}` });
  res.json({ success: true, data: { refund, order: await Order.findById(order._id) } });
}));

router.post('/:refundId/reject', authorize('admin'), wrap(async (req, res) => {
  const refund = await Refund.findOneAndUpdate({ _id: req.params.refundId, status: 'requested' }, { $set: { status: 'rejected', processedBy: req.user._id, failureReason: String(req.body.reason || 'Rejected by administrator').slice(0, 500) } }, { new: true });
  if (!refund) throw httpError('Pending refund request not found', 404);
  res.json({ success: true, data: { refund } });
}));

router.post('/:refundId/process', authorize('admin'), wrap(async (req, res) => {
  const session = await mongoose.startSession();
  let refund;
  try {
    await session.withTransaction(async () => {
      refund = await Refund.findOneAndUpdate({ _id: req.params.refundId, status: 'requested' }, { $set: { status: 'processing', processedBy: req.user._id } }, { new: true, session });
      if (!refund) throw httpError('Pending refund request not found or already processed', 409);
    });
  } finally { await session.endSession(); }
  const payment = await Payment.findById(refund.payment);
  if (!payment?.gatewayPaymentId) {
    refund.status = 'failed';
    refund.failureReason = 'Gateway payment reference is missing';
    await refund.save();
    throw httpError('Gateway payment reference is missing', 409);
  }
  let gatewayRefund;
  try {
    gatewayRefund = await createGatewayRefund({ paymentId: payment.gatewayPaymentId, amount: refund.amount, receipt: `RF-${refund._id}` });
  } catch (error) {
    refund.status = 'failed';
    refund.failureReason = String(error.message || 'Refund gateway request failed').slice(0, 500);
    await refund.save();
    throw error;
  }
  // Once the gateway has accepted the refund, persistence failures must not mark it failed:
  // that could invite a duplicate refund. Leave it processing for webhook reconciliation.
  refund.gatewayRefundId = gatewayRefund.id;
  refund.gatewayStatus = gatewayRefund.status;
  refund.status = gatewayRefund.status === 'processed' ? 'processed' : 'processing';
  if (refund.status === 'processed') refund.processedAt = new Date();
  await refund.save();
  if (refund.status === 'processed') await updateOrderRefundState(refund.order);
  const order = await Order.findById(refund.order);
  await Notification.create({ user: refund.user, title: refund.status === 'processed' ? 'Refund processed' : 'Refund initiated', message: `Refund of ₹${refund.amount.toFixed(2)} for order ${order.orderNumber} is ${refund.status}.`, type: 'payment', link: `/account/orders/${order._id}` });
  res.json({ success: true, data: { refund, order } });
}));

async function updateOrderRefundState(orderId) {
  const totals = await Refund.aggregate([{ $match: { order: new mongoose.Types.ObjectId(orderId), status: 'processed' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
  const order = await Order.findById(orderId);
  if (!order) return null;
  order.paymentStatus = (totals[0]?.total || 0) + 0.001 >= order.total ? 'refunded' : 'partially_refunded';
  await order.save();
  return order;
}

export default router;
