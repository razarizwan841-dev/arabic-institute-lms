// Last-Founder Protection (AUTH_OTP_SPEC.md & TECHNICAL_STANDARDS.md)
const { User, Session } = require('../models');
const AppError = require('../utils/AppError');
const { ROLES, ACCOUNT_STATUS } = require('../config/constants');

let founderLock = Promise.resolve();

// Thread-safe / concurrency-safe founder deactivation check
async function deactivateFounderSafely(targetUserId) {
  // Use a promise queue lock to serialize atomic check in single-process, plus DB verification
  const execute = async () => {
    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      throw new AppError('NOT_FOUND', 'User not found', 404);
    }

    if (targetUser.role === ROLES.FOUNDER) {
      const activeFoundersCount = await User.countDocuments({
        role: ROLES.FOUNDER,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        _id: { $ne: targetUserId }
      });

      if (activeFoundersCount < 1) {
        throw new AppError('FORBIDDEN', 'Cannot deactivate the last active founder', 403);
      }
    }

    targetUser.accountStatus = ACCOUNT_STATUS.DEACTIVATED;
    await targetUser.save();

    // Revoke all sessions for this user
    await Session.updateMany(
      { userId: targetUserId, revokedAt: null },
      { $set: { revokedAt: new Date(), revocationReason: 'account_deactivated' } }
    );

    return targetUser;
  };

  const currentOp = founderLock.then(execute, execute);
  founderLock = currentOp;
  return currentOp;
}

module.exports = {
  deactivateFounderSafely
};
