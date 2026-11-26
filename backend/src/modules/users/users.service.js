import User from './users.model.js';
export async function getProfile(userId) { return User.findById(userId); }
export async function updateProfile(userId, data) {
  return User.findByIdAndUpdate(userId, { $set: data }, { new: true, runValidators: true });
}
