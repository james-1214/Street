import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100, unique: true },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
  description: { type: String, default: '', maxlength: 1000 },
  imageUrl: { type: String, default: '' },
  sortOrder: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

schema.index({ isActive: 1, sortOrder: 1, name: 1 });
export default mongoose.model('Category', schema);
