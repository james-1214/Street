import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as controller from './auth.controller.js';
import { registerSchema, loginSchema, changePasswordSchema } from './auth.validation.js';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/authenticate.js';
import { env } from '../../config/env.js';

const router = Router();
const trustedOrigin = (req, res, next) => {
  const origin = req.get('origin');
  if (origin && origin !== env.FRONTEND_ORIGIN) return res.status(403).json({ success: false, message: 'Untrusted request origin' });
  next();
};
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Please try again later.' } });
router.use(authLimiter);
router.post('/register', validate(registerSchema), controller.register);
router.post('/login', validate(loginSchema), controller.login);
router.post('/refresh', trustedOrigin, controller.refresh);
router.post('/logout', trustedOrigin, controller.logout);
router.patch('/change-password', authenticate, validate(changePasswordSchema), controller.changePassword);
export default router;
