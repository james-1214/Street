import { authenticate, authorize } from './authenticate.js';
export const requireAdmin = [authenticate, authorize('admin')];
