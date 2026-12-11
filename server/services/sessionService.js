// Session Management Service (AUTH_OTP_SPEC.md section 5 & API_CONTRACT.md)
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Session } = require('../models');
const { ROLES, DEFAULTS } = require('../config/constants');
const AppError = require('../utils/AppError');

function getSessionDurationDays(role) {
  if (role === ROLES.ADMIN || role === ROLES.FOUNDER) {
    return parseInt(process.env.SESSION_DAYS_STAFF, 10) || DEFAULTS.SESSION_DAYS_STAFF;
  }
  return parseInt(process.env.SESSION_DAYS_STUDENT, 10) || DEFAULTS.SESSION_DAYS_STUDENT;
}

function generateSessionId() {
  return crypto.randomBytes(32).toString('hex');
}

async function createSession({ userId, role, userAgent, ip }) {
  const sessionId = generateSessionId();
  const durationDays = getSessionDurationDays(role);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

  const session = await Session.create({
    sessionId,
    userId,
    userAgent,
    ip,
    lastUsedAt: now,
    expiresAt
  });

  // Sign JWT with userId, role, and sessionId
  const token = jwt.sign(
    {
      userId: userId.toString(),
      role,
      sessionId
    },
    process.env.JWT_SECRET,
    {
      expiresIn: `${durationDays}d`
    }
  );

  return { session, token, expiresAt };
}

// Revoke all active sessions for a user (e.g. on student new login, or account suspension)
async function revokeAllUserSessions(userId, reason = 'session_replaced') {
  const now = new Date();
  await Session.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: now, revocationReason: reason } }
  );
}

// Revoke a single session
async function revokeSession(sessionId, userId, reason = 'logout') {
  const now = new Date();
  const query = { sessionId };
  if (userId) {
    query.userId = userId;
  }

  const session = await Session.findOneAndUpdate(
    query,
    { $set: { revokedAt: now, revocationReason: reason } },
    { new: true }
  );

  if (!session) {
    throw new AppError('NOT_FOUND', 'Session not found', 404);
  }

  return session;
}

// List active sessions for a user
async function getUserActiveSessions(userId, currentSessionId) {
  const sessions = await Session.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() }
  })
    .sort({ lastUsedAt: -1 })
    .lean();

  return sessions.map((sess) => ({
    sessionId: sess.sessionId,
    userAgent: sess.userAgent,
    ip: sess.ip,
    lastUsedAt: sess.lastUsedAt,
    createdAt: sess.createdAt,
    isCurrent: sess.sessionId === currentSessionId
  }));
}

function getCookieOptions(role) {
  const durationDays = getSessionDurationDays(role);
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    domain: process.env.COOKIE_DOMAIN || undefined,
    maxAge: durationDays * 24 * 60 * 60 * 1000,
    path: '/'
  };
}

module.exports = {
  createSession,
  revokeAllUserSessions,
  revokeSession,
  getUserActiveSessions,
  getCookieOptions
};
