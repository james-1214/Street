import { Router } from 'express';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { requireAdmin } from '../middleware/auth.js';
import { asyncHandler, httpError, slugify } from '../utils/http.js';

const router = Router();
const clean = (value) => String(value || '').trim();

router.get('/', asyncHandler(async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  res.json({ success: true, data: { categories } });
}));

router.get('/admin/all', requireAdmin, asyncHandler(async (_req, res) => {
  const categories = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
  res.json({ success: true, data: { categories } });
}));

router.post('/', requireAdmin, asyncHandler(async (req, res) => {
  const name = clean(req.body.name);
  if (name.length < 2 || name.length > 100) throw httpError('Category name must be between 2 and 100 characters', 400);
  const slug = clean(req.body.slug) || slugify(name);
  if (await Category.exists({ slug })) {
    throw httpError('A category with this name or slug already exists', 409);
  }
  const category = await Category.create({
    name, slug, description: clean(req.body.description),
    imageUrl: clean(req.body.imageUrl), sortOrder: Math.max(0, Number(req.body.sortOrder) || 0),
    isActive: req.body.isActive !== false
  });
  res.status(201).json({ success: true, data: { category } });
}));

router.patch('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const update = {};
  if (req.body.name !== undefined) {
    const name = clean(req.body.name);
    if (name.length < 2 || name.length > 100) throw httpError('Category name must be between 2 and 100 characters', 400);
    update.name = name;
    if (req.body.slug === undefined) update.slug = slugify(name);
  }
  if (req.body.slug !== undefined) update.slug = slugify(req.body.slug);
  if (req.body.description !== undefined) update.description = clean(req.body.description);
  if (req.body.imageUrl !== undefined) update.imageUrl = clean(req.body.imageUrl);
  if (req.body.sortOrder !== undefined) update.sortOrder = Math.max(0, Number(req.body.sortOrder) || 0);
  if (req.body.isActive !== undefined) update.isActive = req.body.isActive === true;
  if (!Object.keys(update).length) throw httpError('No category fields supplied', 400);
  const previous = await Category.findById(req.params.id);
  if (!previous) throw httpError('Category not found', 404);
  const category = await Category.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
  if (update.name && update.name !== previous.name) await Product.updateMany({ category: previous.name }, { $set: { category: update.name } });
  if (!category) throw httpError('Category not found', 404);
  res.json({ success: true, data: { category } });
}));

router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const category = await Category.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
  if (!category) throw httpError('Category not found', 404);
  res.json({ success: true, message: 'Category archived', data: { category } });
}));

export default router;
