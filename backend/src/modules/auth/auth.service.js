import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../users/users.model.js';
import RefreshSession from './auth.model.js';
import { env } from '../../config/env.js';

const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
const refreshExpiry = () => new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 86400000);

function accessToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_ACCESS_SECRET, { expiresIn: env.ACCESS_TOKEN_TTL });
}
async function createSession(user) {
  const token = crypto.randomBytes(48).toString('hex');
  await RefreshSession.create({ user: user._id, tokenHash: hashToken(token), expiresAt: refreshExpiry() });
  return token;
}
export async function register(data) {
  const email = data.email.toLowerCase();
  if (await User.exists({ email })) {
    const error = new Error('An account with this email already exists'); error.statusCode = 409; throw error;
  }
  const passwordHash = await bcrypt.hash(data.password, 12);
  const user = await User.create({ name: data.name, email, phone: data.phone, passwordHash });
  const refreshToken = await createSession(user);
  return { user, accessToken: accessToken(user), refreshToken };
}
export async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await user.comparePassword(password))) {
    const error = new Error('Invalid email or password'); error.statusCode = 401; throw error;
  }
  if (!user.isActive) { const error = new Error('Account is disabled'); error.statusCode = 403; throw error; }
  user.lastLoginAt = new Date();
  await user.save();
  const refreshToken = await createSession(user);
  return { user, accessToken: accessToken(user), refreshToken };
}
export async function rotateRefreshToken(token) {
  if (!token) { const e = new Error('Refresh token missing'); e.statusCode = 401; throw e; }
  const tokenHash = hashToken(token);
  const session = await RefreshSession.findOne({ tokenHash }).select('+tokenHash');
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    const e = new Error('Refresh token is invalid or expired'); e.statusCode = 401; throw e;
  }
  // Revoke before issuing a replacement so a refresh token is single-use.
  session.revokedAt = new Date();
  await session.save();
  const user = await User.findById(session.user);
  if (!user || !user.isActive) { const e = new Error('Account unavailable'); e.statusCode = 401; throw e; }
  const refreshToken = await createSession(user);
  return { user, accessToken: accessToken(user), refreshToken };
}
export async function logout(token) {
  if (token) await RefreshSession.updateOne({ tokenHash: hashToken(token), revokedAt: null }, { $set: { revokedAt: new Date() } });
}
export async function changePassword(userId, currentPassword, newPassword) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !(await user.comparePassword(currentPassword))) {
    const e = new Error('Current password is incorrect'); e.statusCode = 400; throw e;
  }
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  await RefreshSession.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
export async function revokeAllSessions(userId) {
  await RefreshSession.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
