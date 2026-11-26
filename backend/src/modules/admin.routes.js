import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';

const router = Router();
router.use(requireAdmin);
router.get('/dashboard', asyncHandler(async (_req, res) => {
  const [products, orders, pendingOrders, revenue] = await Promise.all([
    Product.countDocuments({ isActive: true }),
    Order.countDocuments(),
    Order.countDocuments({ orderStatus: 'pending' }),
    Order.aggregate([{ $match: { paymentStatus: 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }])
  ]);
  res.json({ success: true, data: { metrics: { products, orders, pendingOrders, revenue: revenue[0]?.total || 0 } } });
}));
export default router;
