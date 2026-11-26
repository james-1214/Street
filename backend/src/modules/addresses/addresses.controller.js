import * as service from './addresses.service.js';
export async function list(req, res, next) {
  try { res.json({ success: true, data: { addresses: await service.list(req.user._id) } }); } catch (e) { next(e); }
}
export async function create(req, res, next) {
  try { res.status(201).json({ success: true, message: 'Address added', data: { address: await service.create(req.user._id, req.validated.body) } }); } catch (e) { next(e); }
}
export async function update(req, res, next) {
  try {
    const address = await service.update(req.user._id, req.params.id, req.validated.body);
    if (!address) return res.status(404).json({ success: false, message: 'Address not found' });
    res.json({ success: true, message: 'Address updated', data: { address } });
  } catch (e) { next(e); }
}
export async function remove(req, res, next) {
  try {
    const address = await service.remove(req.user._id, req.params.id);
    if (!address) return res.status(404).json({ success: false, message: 'Address not found' });
    res.json({ success: true, message: 'Address deleted' });
  } catch (e) { next(e); }
}
