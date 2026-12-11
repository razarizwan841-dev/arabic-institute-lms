// Session and Authentication Middleware (API_CONTRACT.md section 1 & WORKFLOW.md section 0)
const jwt = require('jsonwebtoken');
const { Session, User } = require('../models');
const AppError = require('../utils/AppError');
const { ACCOUNT_STATUS } = require('../config/constants');

async function requireAuth(req, res, next) {
  try {
    let token = null;

    // 1. Check httpOnly cookie first
    if (req.cookies && (req.cookies.token || req.cookies.jwt)) {
      token = req.cookies.token || req.cookies.jwt;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      // 2. Fallback to Authorization header if provided
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('UNAUTHENTICATED', 'Authentication required', 401));
    }

    // 3. Verify JWT
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return next(new AppError('UNAUTHENTICATED', 'Session expired or invalid', 401));
    }

    const { sessionId, userId } = decoded;
    if (!sessionId || !userId) {
      return next(new AppError('UNAUTHENTICATED', 'Invalid session payload', 401));
    }

    // 4. Verify Session in database
    const session = await Session.findOne({ sessionId });
    if (!session) {
      return next(new AppError('UNAUTHENTICATED', 'Session not found', 401));
    }

    if (session.revokedAt) {
      if (session.revocationReason === 'session_replaced') {
        return next(
          new AppError(
            'SESSION_REPLACED',
            'Your account was logged in from another device',
            401
          )
        );
      }
      if (session.revocationReason === 'account_suspended') {
        return next(new AppError('ACCOUNT_SUSPENDED', 'Your account has been suspended', 403));
      }
      if (session.revocationReason === 'account_deactivated') {
        return next(new AppError('ACCOUNT_DEACTIVATED', 'Your account has been deactivated', 403));
      }
      return next(new AppError('UNAUTHENTICATED', 'Session has been revoked', 401));
    }

    if (new Date() > new Date(session.expiresAt)) {
      return next(new AppError('UNAUTHENTICATED', 'Session has expired', 401));
    }

    // 5. Look up User
    const user = await User.findById(userId);
    if (!user) {
      return next(new AppError('UNAUTHENTICATED', 'User no longer exists', 401));
    }

    // 6. Check user status
    if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
      return next(new AppError('ACCOUNT_SUSPENDED', 'Your account has been suspended', 403));
    }
    if (user.accountStatus === ACCOUNT_STATUS.DEACTIVATED) {
      return next(new AppError('ACCOUNT_DEACTIVATED', 'Your account has been deactivated', 403));
    }

    // 7. Update rolling session lastUsedAt
    session.lastUsedAt = new Date();
    await session.save();

    // Attach to request
    req.user = user;
    req.session = session;
    req.sessionId = session.sessionId;

    next();
  } catch (error) {
    next(error);
  }
}

module.exports = requireAuth;
