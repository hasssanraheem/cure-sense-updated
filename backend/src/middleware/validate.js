const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    console.error('[VALIDATE] Failed body:', JSON.stringify(req.body));
    console.error('[VALIDATE] Errors:', JSON.stringify(result.error.flatten().fieldErrors));
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: result.error.flatten().fieldErrors,
    });
  }
  req.body = result.data;
  next();
};

module.exports = validate;