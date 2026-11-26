import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  reason: { type: String, required: true, maxlength: 500 },
  status: { type: String, enum: ['requested','processing','processed','failed','rejected'], default: 'requested', index: true },
  gatewayRefundId: { type: String, default: null, unique: true, sparse: true },
  gatewayStatus: { type: String, default: null },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  processedAt: { type: Date, default: null },
  failureReason: { type: String, default: null }
}, { timestamps: true, versionKey: false });
schema.index({ order:  1, createdAt: -1 });
export default mongoose.model('Refund', schema);
