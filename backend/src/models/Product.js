import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  sku: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
  category: { type: String, trim: true, default: 'Uncategorized', index: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '', maxlength: 5000 },
  imageUrl: { type: String, default: '' },
  frontImageUrl: { type: String, default: '' },
  sideImageUrl: { type: String, default: '' },
  backImageUrl: { type: String, default: '' },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, min: 0, default: null },
  sizes: { type: [String], default: [] },
  colors: { type: [String], default: [] },
  stock: { type: Number, required: true, min: 0, default: 0 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });
schema.index({ isActive: 1, createdAt: -1 });
export default mongoose.model('Product', schema);
