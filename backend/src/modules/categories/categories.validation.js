import {z} from 'zod';
const body=z.object({name:z.string().trim().min(2).max(100),slug:z.string().trim().min(2).max(120).optional(),description:z.string().max(1000).optional(),image:z.object({url:z.string().url(),publicId:z.string().optional()}).optional(),parent:z.string().nullable().optional(),sortOrder:z.coerce.number().int().min(0).optional(),isActive:z.boolean().optional()});
export const createCategorySchema=z.object({body});
export const updateCategorySchema=z.object({body:body.partial().refine(v=>Object.keys(v).length>0,'Provide at least one field')});
