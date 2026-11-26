import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
  type: { type: String, enum: ['adjustment','order_deduction','order_restock','return_restock','correction'], required: true },
  quantityDelta: { type: Number, required: true },
  stockBefore: { type: Number, required: true, min: 0 },
  stockAfter: { type: Number, required: true, min: 0 },
  reason: { type: String, required: true, maxlength: 300 },
  reference: { type: mongoose.Schema.Types.ObjectId, default: null },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true, versionKey: false });
schema.index({ product:  1, createdAt: -1 });
export default mongoose.model('InventoryMovement', schema);
