const { Router } = require('express');
const controller = require('./user.controller');
const { authenticate } = require('../../middleware/auth');
const { allow } = require('../../middleware/rbac');
const validate = require('../../middleware/validate');
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  changePasswordSchema,
  updateStatusSchema,
} = require('./user.validation');

const router = Router();

// ─── Auth (public) ───────────────────────────────────────────────────────────
router.post('/auth/register', validate(registerSchema), controller.register);
router.post('/auth/login', validate(loginSchema), controller.login);
router.post('/auth/logout', authenticate, controller.logout);
router.post('/auth/refresh', validate(refreshSchema), controller.refresh);
router.post('/auth/forgot-password', validate(forgotPasswordSchema), controller.forgotPassword);
router.post('/auth/reset-password', validate(resetPasswordSchema), controller.resetPassword);

// ─── Profile (authenticated) ─────────────────────────────────────────────────
router.get('/users/me', authenticate, controller.getProfile);
router.put('/users/me', authenticate, validate(updateProfileSchema), controller.updateProfile);
router.put('/users/me/password', authenticate, validate(changePasswordSchema), controller.changePassword);
router.get('/users/me/history', authenticate, controller.getHistory);

// ─── Admin only ──────────────────────────────────────────────────────────────
router.get('/users', authenticate, allow('admin'), controller.listUsers);
router.get('/users/:id', authenticate, allow('admin', 'doctor'), controller.getUserById);
router.put('/users/:id/status', authenticate, allow('admin'), validate(updateStatusSchema), controller.updateUserStatus);
router.delete('/users/:id', authenticate, allow('admin'), controller.deleteUser);

module.exports = router;