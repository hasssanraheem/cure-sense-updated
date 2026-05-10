const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('./user.model');
const InteractionHistory = require('./interactionHistory.model');
const { generateTokens, verifyRefreshToken } = require('../../utils/tokens');
const { sendPasswordResetEmail } = require('../../utils/email');

const createError = (message, statusCode) =>
  Object.assign(new Error(message), { statusCode });

// Static accounts that have no DB record
const STATIC_PROFILES = {
  'admin-static': {
    _id: 'admin-static', email: 'admin@curesense.com', role: 'admin',
    isActive: true, isApproved: true, accountStatus: 'active',
    profile: { firstName: 'Admin', lastName: 'CureSense' },
  },
  'testdoctor-static': {
    _id: 'testdoctor-static', email: 'testdoctor@curesense.com', role: 'doctor',
    isActive: true, isApproved: true, accountStatus: 'active',
    profile: { firstName: 'Test', lastName: 'Doctor', specialization: 'General Physician' },
  },
};

const logInteraction = (userId, actionType, metadata = {}) => {
  InteractionHistory.create({ userId, actionType, metadata }).catch(() => {});
};

const sanitize = (user) => {
  const obj = user.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  return obj;
};

// ─── Auth ────────────────────────────────────────────────────────────────────

const register = async ({ email, password, role, profile = {} }) => {
  if (await User.findOne({ email })) {
    throw createError('Email already in use', 409);
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({
    email,
    password: hashedPassword,
    role,
    isApproved: role !== 'doctor', // doctors require admin approval
    profile,
  });

  const tokens = generateTokens(user._id.toString(), user.role);
  await User.findByIdAndUpdate(user._id, { refreshToken: tokens.refreshToken });

  logInteraction(user._id, 'register', { role });

  return { user: sanitize(user), ...tokens };
};

const login = async (email, password) => {
  // ─── STATIC ADMIN ACCOUNT ──────────────────────────────────────────────────
  if (email === 'admin@curesense.com' && password === 'Admin@CS2024') {
    const tokens = generateTokens('admin-static', 'admin');
    return {
      user: {
        _id: 'admin-static',
        email: 'admin@curesense.com',
        role: 'admin',
        isActive: true,
        isApproved: true,
        accountStatus: 'active',
        profile: { firstName: 'Admin', lastName: 'CureSense' },
      },
      ...tokens,
    };
  }

  // ─── STATIC TEST DOCTOR ACCOUNT (pre-approved) ─────────────────────────────
  if (email === 'testdoctor@curesense.com' && password === 'Doctor@Test2024') {
    const tokens = generateTokens('testdoctor-static', 'doctor');
    return {
      user: {
        _id: 'testdoctor-static',
        email: 'testdoctor@curesense.com',
        role: 'doctor',
        isActive: true,
        isApproved: true,
        accountStatus: 'active',
        profile: { firstName: 'Test', lastName: 'Doctor', specialization: 'General Physician' },
      },
      ...tokens,
    };
  }

  const user = await User.findOne({ email }).select('+password +refreshToken');
  if (!user) throw createError('Invalid credentials', 401);

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw createError('Invalid credentials', 401);

  if (!user.isActive) throw createError('Account is deactivated', 403);
  if (!user.isApproved) throw createError('Account pending admin approval', 403);

  const tokens = generateTokens(user._id.toString(), user.role);
  user.refreshToken = tokens.refreshToken;
  await user.save();

  logInteraction(user._id, 'login');

  return { user: sanitize(user), ...tokens };
};

const logout = async (userId) => {
  if (STATIC_PROFILES[userId]) return;
  await User.findByIdAndUpdate(userId, { $unset: { refreshToken: 1 } });
  logInteraction(userId, 'logout');
};

const refreshTokens = async (token) => {
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw createError('Invalid refresh token', 401);
  }

  if (STATIC_PROFILES[payload.userId]) {
    return generateTokens(payload.userId, STATIC_PROFILES[payload.userId].role);
  }

  const user = await User.findById(payload.userId).select('+refreshToken');
  if (!user || user.refreshToken !== token) {
    throw createError('Invalid refresh token', 401);
  }

  const tokens = generateTokens(user._id.toString(), user.role);
  user.refreshToken = tokens.refreshToken;
  await user.save();

  return tokens;
};

const forgotPassword = async (email) => {
  const user = await User.findOne({ email });
  if (!user) return; // silent — don't reveal whether email exists

  const resetToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
  user.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
  await user.save();

  const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${resetToken}`;
  await sendPasswordResetEmail(user.email, resetUrl);
};

const resetPassword = async (token, newPassword) => {
  const hashed = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    passwordResetToken: hashed,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) throw createError('Invalid or expired reset token', 400);

  user.password = await bcrypt.hash(newPassword, 12);
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.refreshToken = undefined; // invalidate all active sessions
  await user.save();

  logInteraction(user._id, 'password_reset');
};

// ─── Profile ─────────────────────────────────────────────────────────────────

const getProfile = async (userId) => {
  if (STATIC_PROFILES[userId]) return STATIC_PROFILES[userId];
  const user = await User.findById(userId);
  if (!user) throw createError('User not found', 404);
  return user;
};

const updateProfile = async (userId, { profile = {} }) => {
  const updateObj = {};
  for (const [key, val] of Object.entries(profile)) {
    updateObj[`profile.${key}`] = val;
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updateObj },
    { new: true, runValidators: true }
  );
  if (!user) throw createError('User not found', 404);

  logInteraction(userId, 'profile_update');
  return user;
};

const changePassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId).select('+password');
  if (!user) throw createError('User not found', 404);

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) throw createError('Current password is incorrect', 400);

  user.password = await bcrypt.hash(newPassword, 12);
  user.refreshToken = undefined; // invalidate all sessions on password change
  await user.save();

  logInteraction(userId, 'password_change');
};

// ─── History ─────────────────────────────────────────────────────────────────

const getHistory = async (userId, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const [history, total] = await Promise.all([
    InteractionHistory.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    InteractionHistory.countDocuments({ userId }),
  ]);
  return { history, total, page, pages: Math.ceil(total / limit) };
};

// ─── Admin ───────────────────────────────────────────────────────────────────

const listUsers = async ({ role, isActive, isApproved, page = 1, limit = 20 }) => {
  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (isApproved !== undefined) filter.isApproved = isApproved === 'true';

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    User.countDocuments(filter),
  ]);
  return { users, total, page: Number(page), pages: Math.ceil(total / limit) };
};

const getUserById = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw createError('User not found', 404);
  return user;
};

const updateUserStatus = async (userId, { isActive, isApproved, role }) => {
  const update = {};
  if (isActive !== undefined) update.isActive = isActive;
  if (isApproved !== undefined) update.isApproved = isApproved;
  if (role !== undefined) update.role = role;

  const user = await User.findByIdAndUpdate(userId, { $set: update }, { new: true });
  if (!user) throw createError('User not found', 404);
  return user;
};

const deleteUser = async (userId) => {
  const user = await User.findByIdAndDelete(userId);
  if (!user) throw createError('User not found', 404);
};

module.exports = {
  register,
  login,
  logout,
  refreshTokens,
  forgotPassword,
  resetPassword,
  getProfile,
  updateProfile,
  changePassword,
  getHistory,
  listUsers,
  getUserById,
  updateUserStatus,
  deleteUser,
};