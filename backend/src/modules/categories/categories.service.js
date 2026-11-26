import Category from './categories.model.js';
import { httpError, slugify, pagination, pageResult } from '../../utils/http.js';
export async function list(query={}) { const {page,limit,skip}=pagination(query); const filter={}; filter.isActive=true; if(query.search)filter.name={$regex:query.search,$options:'i'}; const [items,total]=await Promise.all([Category.find(filter).sort({sortOrder:1,name:1}).skip(skip).limit(limit),Category.countDocuments(filter)]); return pageResult(items,total,page,limit); }
export async function get(id) { const filter=/^[a-f\d]{24}$/i.test(id)?{_id:id}:{slug:id}; const item=await Category.findOne(filter); if(!item)throw httpError('Category not found',404); return item; }
export async function create(data) { const slug=data.slug||slugify(data.name); if(await Category.exists({$or:[{slug},{name:data.name}]}))throw httpError('Category name or slug already exists',409); return Category.create({...data,slug}); }
export async function update(id,data) { if(data.name&&!data.slug)data.slug=slugify(data.name); const item=await Category.findByIdAndUpdate(id,{$set:data},{new:true,runValidators:true}); if(!item)throw httpError('Category not found',404); return item; }
export async function remove(id) { const item=await Category.findByIdAndUpdate(id,{$set:{isActive:false}},{new:true}); if(!item)throw httpError('Category not found',404); return item; }
