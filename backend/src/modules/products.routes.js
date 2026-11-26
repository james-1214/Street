import { Router } from 'express';
import { z } from 'zod';
import Product from '../models/Product.js';
import { requireAdmin } from '../middleware/auth.js';
import { asyncHandler, httpError, slugify } from '../utils/http.js';

const router = Router();
const productInput = z.object({
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().max(40).optional(),
  category: z.string().trim().min(2).max(80).optional().default('Uncategorized'),
  description: z.string().max(5000).optional().default(''),
  imageUrl: z.string().url().or(z.literal('')).optional().default(''),
  frontImageUrl: z.string().url().or(z.literal('')).optional().default(''),
  sideImageUrl: z.string().url().or(z.literal('')).optional().default(''),
  backImageUrl: z.string().url().or(z.literal('')).optional().default(''),
  price: z.coerce.number().min(0),
  compareAtPrice: z.coerce.number().min(0).optional().nullable(),
  sizes: z.array(z.string().trim().min(1).max(12)).optional().default([]),
  colors: z.array(z.string().trim().min(1).max(40)).optional().default([]),
  stock: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().optional().default(true)
}).strict();

router.get('/', asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.search) {
    const term = String(req.query.search).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.name = { $regex: term, $options: 'i' };
  }
  const products = await Product.find(filter).sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, data: { products } });
}));
const listAdmin = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 100));
  const products = await Product.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
  const total = await Product.countDocuments();
  res.json({ success: true, data: { products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
});
router.get('/admin/list/all', requireAdmin, listAdmin);
router.get('/admin/all', requireAdmin, listAdmin);
router.get('/:id', asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, isActive: true });
  if (!product) throw httpError('Product not found', 404);
  res.json({ success: true, data: { product } });
}));
router.post('/', requireAdmin, asyncHandler(async (req, res) => {
  const input = productInput.parse(req.body);
  const product = await Product.create({ ...input, slug: `${slugify(input.name)}-${Date.now().toString(36)}` });
  res.status(201).json({ success: true, data: { product } });
}));
router.patch('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const input = productInput.partial().refine(v => Object.keys(v).length > 0).parse(req.body);
  const product = await Product.findByIdAndUpdate(req.params.id, { $set: input }, { new: true, runValidators: true });
  if (!product) throw httpError('Product not found', 404);
  res.json({ success: true, data: { product } });
}));
router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!product) throw httpError('Product not found', 404);
  res.json({ success: true, message: 'Product archived', data: { product } });
}));
export default router;
