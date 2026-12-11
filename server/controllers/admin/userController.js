// Admin User Controller (M5a) – API_CONTRACT.md section 6 (staff account actions)
const { User } = require('../../models');
const { ROLES } = require('../../config/constants');
const { deactivateFounderSafely } = require('../../utils/founderProtection');
const AppError = require('../../utils/AppError');

// PATCH /api/admin/users/:id/deactivate – soft delete a user (students/teachers/staff), sessions revoked.
// Admins can only deactivate their own account; founder can deactivate any staff user.
async function deactivateUser(req, res, next) {
  const actingUser = req.user;
  const targetId = req.params.id;

  if (actingUser.role === ROLES.ADMIN && String(actingUser._id) !== String(targetId)) {
    throw new AppError('FORBIDDEN', 'Admins can only deactivate their own account', 403);
  }

  const user = await deactivateFounderSafely(targetId);

  res.status(200).json({
    data: {
      id: user._id,
      accountStatus: user.accountStatus
    }
  });
}

module.exports = {
  deactivateUser
};
