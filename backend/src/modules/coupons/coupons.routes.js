import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import Coupon from './coupons.model.js';
import Cart from '../cart/cart.model.js';
import { asyncHandler, httpError } from '../../utils/http.js';
const router = Router();
const wrap = asyncHandler;

router.get('/', authenticate, authorize('admin'), wrap(async (req, res) => {
  res.json({ success: true, data: { coupons: await Coupon.find().sort({ createdAt: -1 }) } });
}));
router.post('/', authenticate, authorize('admin'), wrap(async (req, res) => {
  const data = { ...req.body, code: String(req.body.code || '').trim().toUpperCase() };
  if (!data.code || !['percentage', 'fixed'].includes(data.type) || !(Number(data.value) > 0)) throw httpError('Valid code, type and value are required');
  if (data.type === 'percentage' && data.value > 100) throw httpError('Percentage cannot exceed 100');
  res.status(201).json({ success: true, data: { coupon: await Coupon.create(data) } });
}));
router.patch('/:id', authenticate, authorize('admin'), wrap(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
  if (!coupon) throw httpError('Coupon not found', 404);
  res.json({ success: true, data: { coupon } });
}));
router.delete('/:id', authenticate, authorize('admin'), wrap(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
  if (!coupon) throw httpError('Coupon not found', 404);
  res.json({ success: true, data: { coupon } });
}));

// Customer preview is calculated from the authenticated customer's server-side cart,
// never from a client-supplied subtotal or client-supplied product prices.
router.post('/validate', authenticate, wrap(async (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const coupon = await Coupon.findOne({ code, isActive: true });
  const now = new Date();
  if (!coupon || coupon.startsAt > now || (coupon.endsAt && coupon.endsAt < now)) throw httpError('Coupon is invalid or expired');
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) throw httpError('Coupon usage limit reached');
  const used = coupon.usedBy.find(entry => entry.user.equals(req.user._id));
  if (used && used.count >= coupon.perUserLimit) throw httpError('You have reached this coupon usage limit');
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
  if (!cart?.items.length) throw httpError('Your cart is empty');
  let subtotal = 0;
  const pricedItems = cart.items.map(item => {
    const product = item.product;
    if (!product || !product.isActive) return null;
    const variant = item.variantId ? product.variants.id(item.variantId) : null;
    const saleActive = !variant && product.salePrice != null && (!product.saleStartsAt || product.saleStartsAt <= now) && (!product.saleEndsAt || product.saleEndsAt >= now);
    const unitPrice = variant?.price ?? (saleActive ? Math.min(product.price, product.salePrice) : product.price);
    const lineTotal = unitPrice * item.quantity;
    subtotal += lineTotal;
    return { productId: product._id, categoryId: product.category, lineTotal };
  }).filter(Boolean);
  if (subtotal < coupon.minOrderAmount) throw httpError(`Minimum order amount is ${coupon.minOrderAmount}`);
  const eligible = pricedItems.filter(item => (!coupon.applicableProducts.length && !coupon.applicableCategories.length) || coupon.applicableProducts.some(id => id.equals(item.productId)) || coupon.applicableCategories.some(id => id.equals(item.categoryId)));
  const eligibleAmount = eligible.reduce((sum, item) => sum + item.lineTotal, 0);
  if (!eligibleAmount) throw httpError('This coupon does not apply to products in your cart');
  let discount = coupon.type === 'percentage' ? eligibleAmount * coupon.value / 100 : coupon.value;
  if (coupon.maxDiscount !== null) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(eligibleAmount, Math.round(discount * 100) / 100);
  res.json({ success: true, data: { coupon: { id: coupon._id, code: coupon.code, type: coupon.type, value: coupon.value }, subtotal, eligibleAmount, discount, estimatedTotal: Math.max(0, subtotal - discount) } });
}));
export default router;
