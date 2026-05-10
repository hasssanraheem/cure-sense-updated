const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  console.error(`[ERROR] ${statusCode} — ${err.message}`, err.stack?.split('\n')[1]?.trim() ?? '');
  const message =
    statusCode === 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message;

  res.status(statusCode).json({ success: false, message });
};

module.exports = errorHandler;