const service = require('./user.service');

// ─── Auth ────────────────────────────────────────────────────────────────────

const register = async (req, res) => {
  const result = await service.register(req.body);
  res.status(201).json({ success: true, data: result });
};

const login = async (req, res) => {
  const result = await service.login(req.body.email, req.body.password);
  res.status(200).json({ success: true, data: result });
};

const logout = async (req, res) => {
  await service.logout(req.user.userId);
  res.status(200).json({ success: true, message: 'Logged out' });
};

const refresh = async (req, res) => {
  const tokens = await service.refreshTokens(req.body.refreshToken);
  res.status(200).json({ success: true, data: tokens });
};

const forgotPassword = async (req, res) => {
  await service.forgotPassword(req.body.email);
  res.status(200).json({
    success: true,
    message: 'If that email exists, a reset link was sent',
  });
};

const resetPassword = async (req, res) => {
  await service.resetPassword(req.body.token, req.body.password);
  res.status(200).json({ success: true, message: 'Password reset successfully' });
};

// ─── Profile ─────────────────────────────────────────────────────────────────

const getProfile = async (req, res) => {
  const user = await service.getProfile(req.user.userId);
  res.status(200).json({ success: true, data: user });
};

const updateProfile = async (req, res) => {
  const user = await service.updateProfile(req.user.userId, req.body);
  res.status(200).json({ success: true, data: user });
};

const changePassword = async (req, res) => {
  await service.changePassword(
    req.user.userId,
    req.body.currentPassword,
    req.body.newPassword
  );
  res.status(200).json({ success: true, message: 'Password changed' });
};

const getHistory = async (req, res) => {
  const { page, limit } = req.query;
  const result = await service.getHistory(req.user.userId, Number(page), Number(limit));
  res.status(200).json({ success: true, data: result });
};

// ─── Admin ───────────────────────────────────────────────────────────────────

const getUserById = async (req, res) => {
  const user = await service.getUserById(req.params.id);
  res.status(200).json({ success: true, data: user });
};

const listUsers = async (req, res) => {
  const result = await service.listUsers(req.query);
  res.status(200).json({ success: true, data: result });
};

const updateUserStatus = async (req, res) => {
  const user = await service.updateUserStatus(req.params.id, req.body);
  res.status(200).json({ success: true, data: user });
};

const deleteUser = async (req, res) => {
  await service.deleteUser(req.params.id);
  res.status(200).json({ success: true, message: 'User deleted' });
};

module.exports = {
  register,
  login,
  getUserById,
  logout,
  refresh,
  forgotPassword,
  resetPassword,
  getProfile,
  updateProfile,
  changePassword,
  getHistory,
  listUsers,
  updateUserStatus,
  deleteUser,
};