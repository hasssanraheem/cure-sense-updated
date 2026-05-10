const { verifyAccessToken } = require('../utils/tokens');
const User = require('../modules/user/user.model');

// Static accounts that have no DB record — must be checked before the DB lookup
// to avoid a CastError on non-ObjectId IDs.
const STATIC_USERS = {
  'admin-static':      { role: 'admin' },
  'testdoctor-static': { role: 'doctor' },
};

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  try {
    const token = authHeader.split(' ')[1];
    const payload = verifyAccessToken(token);

    if (STATIC_USERS[payload.userId]) {
      req.user = { userId: payload.userId, role: STATIC_USERS[payload.userId].role };
      return next();
    }

    const user = await User.findById(payload.userId).select('role isActive isApproved');
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    req.user = { userId: user._id.toString(), role: user.role };
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

module.exports = { authenticate };