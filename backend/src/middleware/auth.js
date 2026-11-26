import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import Admin from '../models/Admin.js';
import { asyncHandler, httpError } from '../utils/http.js';

export const requireAdmin = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw httpError('Admin authentication required', 401);
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw httpError('Invalid or expired admin token', 401);
  }
  if (payload.role !== 'admin') throw httpError('Admin access required', 403);
  const admin = await Admin.findById(payload.sub).select('_id name email isActive');
  if (!admin || !admin.isActive) throw httpError('Admin account unavailable', 401);
  req.admin = admin;
  next();
});
