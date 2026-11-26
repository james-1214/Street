import Address from './addresses.model.js';
export async function list(userId) { return Address.find({ user: userId }).sort({ isDefault: -1, createdAt: -1 }); }
export async function create(userId, data) {
  if (data.isDefault || !(await Address.exists({ user: userId }))) {
    await Address.updateMany({ user: userId }, { $set: { isDefault: false } });
    data.isDefault = true;
  }
  return Address.create({ ...data, user: userId });
}
export async function update(userId, id, data) {
  if (data.isDefault === true) await Address.updateMany({ user: userId }, { $set: { isDefault: false } });
  return Address.findOneAndUpdate({ _id: id, user: userId }, { $set: data }, { new: true, runValidators: true });
}
export async function remove(userId, id) {
  const address = await Address.findOneAndDelete({ _id: id, user: userId });
  if (address?.isDefault) {
    const next = await Address.findOne({ user: userId }).sort({ createdAt: -1 });
    if (next) { next.isDefault = true; await next.save(); }
  }
  return address;
}
