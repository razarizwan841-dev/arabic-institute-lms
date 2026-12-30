// Session Management Service (AUTH_OTP_SPEC.md section 5 & API_CONTRACT.md)
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Session } from '../models/index.js';
import { ROLES, DEFAULTS } from '../config/constants.js';
import AppError from '../utils/AppError.js';

function getSessionPolicy(role) {
  const r = String(role || '').toLowerCase();
  if (r === ROLES.ADMIN) {
    return {
      absoluteMs: (DEFAULTS.SESSION_ABSOLUTE_HOURS_ADMIN || 8) * 60 * 60 * 1000,
      idleMs: (DEFAULTS.SESSION_IDLE_MINUTES_ADMIN || 240) * 60 * 1000,
    };
  }
  if (r === ROLES.FOUNDER) {
    return {
      absoluteMs: (DEFAULTS.SESSION_ABSOLUTE_HOURS_FOUNDER || 8) * 60 * 60 * 1000,
      idleMs: (DEFAULTS.SESSION_IDLE_MINUTES_FOUNDER || 240) * 60 * 1000,
    };
  }
  if (r === ROLES.TEACHER) {
    return {
      absoluteMs: (DEFAULTS.SESSION_ABSOLUTE_HOURS_TEACHER || 8) * 60 * 60 * 1000,
      idleMs: (DEFAULTS.SESSION_IDLE_MINUTES_TEACHER || 240) * 60 * 1000,
    };
  }
  // student (default)
  return {
    absoluteMs: (DEFAULTS.SESSION_ABSOLUTE_HOURS_STUDENT || 24) * 60 * 60 * 1000,
    idleMs: (DEFAULTS.SESSION_IDLE_MINUTES_STUDENT || 1440) * 60 * 1000,
  };
}

function generateSessionId() {
  return crypto.randomBytes(32).toString('hex');
}

async function createSession({ userId, role, userAgent, ip }) {
  const sessionId = generateSessionId();
  const { absoluteMs } = getSessionPolicy(role);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + absoluteMs);

  const session = await Session.create({
    sessionId,
    userId,
    userAgent,
    ip,
    lastUsedAt: now,
    expiresAt
  });

  // JWT expiry must never exceed absolute session expiry.
  const token = jwt.sign(
    {
      userId: userId.toString(),
      role,
      sessionId
    },
    process.env.JWT_SECRET,
    {
      expiresIn: Math.max(1, Math.floor(absoluteMs / 1000))
    }
  );

  return { session, token, expiresAt };
}

// Revoke all active sessions for a user (e.g. on login, role/status/email change)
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

// Delete a single session row (hard logout). Missing row is treated as already logged out.
async function deleteSession(sessionId, userId) {
  const query = { sessionId };
  if (userId) query.userId = userId;
  const res = await Session.deleteOne(query);
  return res.deletedCount > 0;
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
  const { absoluteMs } = getSessionPolicy(role);
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    domain: process.env.COOKIE_DOMAIN || undefined,
    maxAge: absoluteMs,
    path: '/'
  };
}

export {
  getSessionPolicy,
  createSession,
  revokeAllUserSessions,
  revokeSession,
  deleteSession,
  getUserActiveSessions,
  getCookieOptions
};
