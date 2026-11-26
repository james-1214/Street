export function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, next) {
  let status = Number.isInteger(err.statusCode) ? err.statusCode : 500;
  let message = err.message || 'Internal server error';
  if (err?.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    message = `${field} already exists`;
  } else if (err?.name === 'CastError') {
    status = 400;
    message = 'Invalid resource identifier';
  } else if (err?.name === 'ValidationError') {
    status = 400;
    message = 'Data validation failed';
  }
  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    message: status >= 500 ? 'Internal server error' : message,
    ...(process.env.NODE_ENV === 'development' && status >= 500 ? { detail: err.message } : {})
  });
}
