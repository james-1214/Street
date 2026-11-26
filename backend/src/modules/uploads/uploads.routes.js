import { Router } from 'express';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { asyncHandler } from '../../utils/http.js';
import { createUploadSignature } from '../../config/cloudinary.js';
const router = Router();
router.post('/signature', ...requireAdmin, asyncHandler(async (req, res) => {
  const allowed = ['products', 'categories', 'collections', 'banners'];
  const requested = String(req.body.folder || 'products').toLowerCase();
  if (!allowed.includes(requested)) {
    const error = new Error('Unsupported upload folder'); error.statusCode = 400; throw error;
  }
  res.json({ success: true, data: { upload: createUploadSignature({ folder: `styleluxe/${requested}` }) } });
}));
export default router;
