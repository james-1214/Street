import * as service from './products.service.js';
import Product from './products.model.js';
import { asyncHandler, pagination, pageResult } from '../../utils/http.js';
export const listAdmin = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.query.isActive === 'true') filter.isActive = true;
  else if (req.query.isActive === 'false') filter.isActive = false;
  if (req.query.search) filter.name = { $regex: req.query.search, $options: 'i' };
  const [items, total] = await Promise.all([Product.find(filter).populate('category', 'name slug').sort({ createdAt: -1 }).skip(skip).limit(limit), Product.countDocuments(filter)]);
  res.json({ success: true, data: pageResult(items, total, page, limit) });
});
export const list = asyncHandler(async (req, res) => res.json({ success: true, data: await service.list(req.query) }));
export const get = asyncHandler(async (req, res) => res.json({ success: true, data: { product: await service.get(req.params.id) } }));
export const create = asyncHandler(async (req, res) => res.status(201).json({ success: true, data: { product: await service.create(req.validated.body) } }));
export const update = asyncHandler(async (req, res) => res.json({ success: true, data: { product: await service.update(req.params.id, req.validated.body) } }));
export const remove = asyncHandler(async (req, res) => res.json({ success: true, data: { product: await service.archive(req.params.id) } }));
