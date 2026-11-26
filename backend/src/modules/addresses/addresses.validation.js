import { z } from 'zod';
const addressFields = {
  fullName: z.string().trim().min(2).max(80),
  // phone: z.string().trim().regex(/^\\+?[0-9\\s()-]{7,20}$/),
  phone: z.string().trim().regex(/^\+?[0-9\s()-]{7,20}$/),
  line1: z.string().trim().min(3).max(150),
  line2: z.string().trim().max(150).optional(),
  landmark: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(4).max(12),
  country: z.string().trim().min(2).max(80).default('India'),
  type: z.enum(['home','work','other']).default('home'),
  isDefault: z.boolean().default(false)
};
export const createAddressSchema = z.object({ body: z.object(addressFields) });
export const updateAddressSchema = z.object({
  body: z.object(Object.fromEntries(Object.entries(addressFields).map(([k,v]) => [k,v.optional()]))
    ).refine(v => Object.keys(v).length > 0, 'Provide at least one field to update')
});
