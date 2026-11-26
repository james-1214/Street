import { z } from 'zod';
export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80).optional(),
    // phone: z.string().trim().regex(/^\\+?[0-9\\s()-]{7,20}$/).nullable().optional()
    phone: z.string().trim().regex(/^\+?[0-9\s()-]{7,20}$/).nullable().optional()
  }).refine(v => Object.keys(v).length > 0, 'Provide at least one field to update')
});
