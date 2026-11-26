import { Router } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { requireAdmin } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { asyncHandler, httpError } from '../utils/http.js';
import { createWhatsAppOrderUrl } from '../utils/whatsapp.js';
import { canTransitionOrder, ORDER_STATUSES } from '../domain/order-lifecycle.js';

const router = Router();
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid product or order ID');
const customerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^[+0-9 ()-]{8,20}$/),
  email: z.string().trim().email().optional().or(z.literal('')).default(''),
  shippingAddress: z.string().trim().min(8).max(500),
  productId: objectId,
  quantity: z.coerce.number().int().min(1).max(20),
  paymentMethod: z.enum(['cod', 'upi', 'other']).default('cod')
}).strict();
const statusSchema = z.object({
  orderStatus: z.enum(ORDER_STATUSES),
  paymentStatus: z.enum(['pending', 'paid', 'failed']).optional(),
  adminNote: z.string().trim().max(1000).optional()
}).strict();

// Customer places an order. Stock deduction and order creation are one MongoDB transaction.
router.post('/', asyncHandler(async (req, res) => {
  const input = customerSchema.parse(req.body);
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      const product = await Product.findOneAndUpdate(
        { _id: input.productId, isActive: true, stock: { $gte: input.quantity } },
        { $inc: { stock: -input.quantity } },
        { new: true, session }
      );
      if (!product) throw httpError('Product is unavailable or requested quantity is out of stock', 409);

      const unitPrice = product.price;
      const lineTotal = Number((unitPrice * input.quantity).toFixed(2));
      const orderNumber = `SL-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const created = await Order.create([{
        orderNumber,
        customer: { name: input.name, phone: input.phone, email: input.email },
        shippingAddress: input.shippingAddress,
        items: [{ product: product._id, name: product.name, imageUrl: product.imageUrl, unitPrice, quantity: input.quantity, lineTotal }],
        subtotal: lineTotal,
        total: lineTotal,
        paymentMethod: input.paymentMethod,
        orderStatus: 'pending',
        paymentStatus: 'pending'
      }], { session });
      order = created[0];
    });
  } finally {
    await session.endSession();
  }

  const whatsappUrl = createWhatsAppOrderUrl(env.WHATSAPP_ADMIN_NUMBER, order);
  res.status(201).json({
    success: true,
    message: 'Order created. Continue to WhatsApp and tap Send to notify the store.',
    data: { order, whatsappUrl, whatsappConfigured: Boolean(whatsappUrl) }
  });
}));

// Admin list: bounded pagination and optional status filter.
router.get('/admin/all', requireAdmin, asyncHandler(async (req, res) => {
  const querySchema = z.object({
    status: z.enum(ORDER_STATUSES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25)
  }).strict();
  const query = querySchema.parse(req.query);
  const filter = query.status ? { orderStatus: query.status } : {};
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Order.countDocuments(filter)
  ]);
  res.json({ success: true, data: { orders, pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) } } });
}));

router.get('/admin/:id', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError('Invalid order ID', 400);
  const order = await Order.findById(req.params.id);
  if (!order) throw httpError('Order not found', 404);
  res.json({ success: true, data: { order } });
}));

// Status changes and stock restoration happen in the same transaction.
router.patch('/admin/:id/status', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError('Invalid order ID', 400);
  const body = statusSchema.parse(req.body);
  const session = await mongoose.startSession();
  let updatedOrder;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order) throw httpError('Order not found', 404);
      if (!canTransitionOrder(order.orderStatus, body.orderStatus)) {
        throw httpError(`Cannot change order status from ${order.orderStatus} to ${body.orderStatus}`, 409);
      }
      order.orderStatus = body.orderStatus;
      if (body.paymentStatus) order.paymentStatus = body.paymentStatus;
      if (body.adminNote !== undefined) order.adminNote = body.adminNote;
      await order.save({ session });

      if (body.orderStatus === 'cancelled') {
        for (const item of order.items) {
          await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
        }
      }
      updatedOrder = order;
    });
  } finally {
    await session.endSession();
  }
  res.json({ success: true, data: { order: updatedOrder } });
}));

export default router;
