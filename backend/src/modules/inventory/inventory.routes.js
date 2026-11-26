import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import Product from '../products/products.model.js';
import InventoryMovement from './inventory-movement.model.js';
import { recordInventoryMovement } from '../../services/inventory-audit.js';
import { validateStockAdjustment } from '../../domain/order-lifecycle.js';
import { asyncHandler, httpError } from '../../utils/http.js';

const router = Router();
const wrap = asyncHandler;
router.use(authenticate, authorize('admin'));

router.get('/movements', wrap(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 25);
  const filter = {};
  if (req.query.productId) filter.product = req.query.productId;
  const [items, total] = await Promise.all([
    InventoryMovement.find(filter).populate('product', 'name sku').populate('performedBy', 'name email').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    InventoryMovement.countDocuments(filter)
  ]);
  res.json({ success: true, data: { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } } });
}));

router.get('/low-stock', wrap(async (_req, res) => {
  const items = await Product.find({ isActive: true, $expr: { $lte: ['$stock', '$lowStockThreshold'] } }).select('name sku stock lowStockThreshold variants').sort({ stock: 1 });
  res.json({ success: true, data: { items } });
}));

router.patch('/:productId/adjust', wrap(async (req, res) => {
  const delta = Number(req.body.delta);
  const session = await mongoose.startSession();
  let product;
  try {
    await session.withTransaction(async () => {
      product = await Product.findById(req.params.productId).session(session);
      if (!product) throw httpError('Product not found', 404);
      const validation = validateStockAdjustment(product.stock, delta);
      if (!validation.valid) throw httpError(validation.reason === 'insufficient_stock' ? 'Stock cannot become negative' : 'delta must be a non-zero integer', validation.reason === 'insufficient_stock' ? 409 : 400);
      product.stock = validation.after;
      await product.save({ session });
      await recordInventoryMovement({ product: product._id, type: 'adjustment', quantityDelta: delta, stockBefore: validation.before, stockAfter: validation.after, reason: req.body.reason || 'Admin stock adjustment', performedBy: req.user._id, session });
    });
  } finally { await session.endSession(); }
  res.json({ success: true, data: { product } });
}));

router.patch('/:productId/variants/:variantId/adjust', wrap(async (req, res) => {
  const delta = Number(req.body.delta);
  const session = await mongoose.startSession();
  let product;
  let variant;
  try {
    await session.withTransaction(async () => {
      product = await Product.findById(req.params.productId).session(session);
      if (!product) throw httpError('Product not found', 404);
      variant = product.variants.id(req.params.variantId);
      if (!variant) throw httpError('Product variant not found', 404);
      const validation = validateStockAdjustment(variant.stock, delta);
      if (!validation.valid) throw httpError(validation.reason === 'insufficient_stock' ? 'Variant stock cannot become negative' : 'delta must be a non-zero integer', validation.reason === 'insufficient_stock' ? 409 : 400);
      variant.stock = validation.after;
      await product.save({ session });
      await recordInventoryMovement({ product: product._id, variantId: variant._id, type: 'adjustment', quantityDelta: delta, stockBefore: validation.before, stockAfter: validation.after, reason: req.body.reason || 'Admin variant stock adjustment', performedBy: req.user._id, session });
    });
  } finally { await session.endSession(); }
  res.json({ success: true, data: { product, variant } });
}));

router.patch('/:productId', wrap(async (req, res) => {
  const stock = Number(req.body.stock);
  if (!Number.isInteger(stock) || stock < 0) throw httpError('stock must be a non-negative integer');
  const session = await mongoose.startSession();
  let product;
  try {
    await session.withTransaction(async () => {
      product = await Product.findById(req.params.productId).session(session);
      if (!product) throw httpError('Product not found', 404);
      const before = product.stock;
      product.stock = stock;
      await product.save({ session });
      const delta = stock - before;
      if (delta) await recordInventoryMovement({ product: product._id, type: 'correction', quantityDelta: delta, stockBefore: before, stockAfter: stock, reason: req.body.reason || 'Admin stock correction', performedBy: req.user._id, session });
    });
  } finally { await session.endSession(); }
  res.json({ success: true, data: { product } });
}));

export default router;
