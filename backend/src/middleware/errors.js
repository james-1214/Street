export function notFound(_req, res) {
  res.status(404).json({ success: false, message: 'API route not found' });
}
export function errorHandler(error, _req, res, _next) {
  if (error?.code === 11000) {
    return res.status(409).json({ success: false, message: 'A record with this value already exists' });
  }
  if (error?.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: error.message });
  }
  if (error?.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid ID format' });
  }
  const status = error.statusCode || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    success: false,
    message: status >= 500 ? 'Internal server error' : error.message
  });
}
