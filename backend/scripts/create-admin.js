import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import Admin from '../src/models/Admin.js';

if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before creating the admin.');
}
await mongoose.connect(env.MONGODB_URI);
try {
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  const admin = await Admin.findOneAndUpdate(
    { email: env.ADMIN_EMAIL.toLowerCase() },
    { $set: { name: 'Store Admin', email: env.ADMIN_EMAIL.toLowerCase(), passwordHash, isActive: true } },
    { new: true, upsert: true, runValidators: true }
  );
  console.log(`Admin account ready: ${admin.email}`);
} finally {
  await mongoose.disconnect();
}
