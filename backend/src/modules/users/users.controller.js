import * as service from './users.service.js';
export async function getMe(req, res, next) {
  try { res.json({ success: true, data: { user: await service.getProfile(req.user._id) } }); } catch (e) { next(e); }
}
export async function updateMe(req, res, next) {
  try { res.json({ success: true, message: 'Profile updated', data: { user: await service.updateProfile(req.user._id, req.validated.body) } }); } catch (e) { next(e); }
}
