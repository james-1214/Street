import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import Admin from '../models/Admin.js';
import { env } from '../config/env.js';
import { asyncHandler, httpError } from '../utils/http.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const adminLoginHandler = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) throw httpError('Email and password are required');
  const admin = await Admin.findOne({ email }).select('+passwordHash');
  if (!admin || !admin.isActive || !(await bcrypt.compare(password, admin.passwordHash))) {
    throw httpError('Invalid email or password', 401);
  }
  const token = jwt.sign({ sub: admin._id.toString(), role: 'admin' }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
  const adminData = { id: admin._id, name: admin.name, email: admin.email };
  // `token` is retained for compatibility; `accessToken` is the clearer frontend contract.
  res.json({ success: true, data: { token, accessToken: token, admin: adminData } });
});

// Support both paths so existing local clients using /auth/login keep working.
router.post('/login', limiter, adminLoginHandler);
router.post('/admin/login', limiter, adminLoginHandler);
export default router;
