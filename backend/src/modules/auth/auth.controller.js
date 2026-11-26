import * as service from './auth.service.js';
import { env } from '../../config/env.js';

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: `${env.API_PREFIX}/auth`
};
function setRefreshCookie(res, token) {
  res.cookie('styleluxe_refresh', token, { ...cookieOptions, maxAge: env.REFRESH_TOKEN_DAYS * 86400000 });
}
function clearRefreshCookie(res) { res.clearCookie('styleluxe_refresh', cookieOptions); }

export async function register(req, res, next) {
  try {
    const result = await service.register(req.validated.body);
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ success: true, message: 'Account created', data: { user: result.user, accessToken: result.accessToken } });
  } catch (e) { next(e); }
}
export async function login(req, res, next) {
  try {
    const result = await service.login(req.validated.body);
    setRefreshCookie(res, result.refreshToken);
    res.json({ success: true, message: 'Login successful', data: { user: result.user, accessToken: result.accessToken } });
  } catch (e) { next(e); }
}
export async function refresh(req, res, next) {
  try {
    const result = await service.rotateRefreshToken(req.cookies.styleluxe_refresh);
    setRefreshCookie(res, result.refreshToken);
    res.json({ success: true, data: { user: result.user, accessToken: result.accessToken } });
  } catch (e) { clearRefreshCookie(res); next(e); }
}
export async function logout(req, res, next) {
  try {
    await service.logout(req.cookies.styleluxe_refresh);
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (e) { next(e); }
}
export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.validated.body;
    await service.changePassword(req.user._id, currentPassword, newPassword);
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Password changed. Please log in again on all devices.' });
  } catch (e) { next(e); }
}
