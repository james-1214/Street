import { z } from 'zod';

const image = z.object({
  url: z.string().url(),
  publicId: z.string().optional(),
  alt: z.string().max(200).optional(),
  isPrimary: z.boolean().optional()
});

const body = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(200).optional(),
  sku: z.string().trim().max(80).optional(),
  description: z.string().max(10000).optional(),
  shortDescription: z.string().max(400).optional(),
  category: z.string(),
  images: z.array(image).max(20).optional(),
  price: z.coerce.number().min(0),
  salePrice: z.coerce.number().min(0).nullable().optional(),
  saleStartsAt: z.coerce.date().nullable().optional(),
  saleEndsAt: z.coerce.date().nullable().optional(),
  compareAtPrice: z.coerce.number().min(0).nullable().optional(),
  costPrice: z.coerce.number().min(0).nullable().optional(),
  stock: z.coerce.number().int().min(0).optional(),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),

  variants: z.array(z.object({
    sku: z.string().optional(),
    name: z.string().optional(),
    options: z.record(z.string(), z.string()).optional(),
    price: z.coerce.number().min(0).optional(),
    stock: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional()
  })).optional(),

  tags: z.array(z.string().max(40)).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  isNewArrival: z.boolean().optional()
});

export const createProductSchema = z.object({ body });

export const updateProductSchema = z.object({
  body: body.partial().refine(
    v => Object.keys(v).length > 0,
    'Provide at least one field'
  )
});
