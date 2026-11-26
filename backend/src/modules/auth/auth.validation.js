import { z } from 'zod';
const password = z.string().min(8).max(72);
export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(254),
    // phone: z.string().trim().regex(/^\\+?[0-9\\s()-]{7,20}$/).optional(),
    phone: z.string().trim().regex(/^\+?[0-9\s()-]{7,20}$/).optional(),
    password
  })
});
export const loginSchema = z.object({
  body: z.object({ email: z.string().trim().email(), password: z.string().min(1).max(72) })
});
export const changePasswordSchema = z.object({
  body: z.object({ currentPassword: z.string().min(1).max(72), newPassword: password })
});
