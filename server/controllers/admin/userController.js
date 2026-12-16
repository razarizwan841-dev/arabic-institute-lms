// Admin User Controller (M5a) – API_CONTRACT.md section 6 (staff account actions)
import { User } from '../../models/index.js';
import { ROLES } from '../../config/constants.js';
import { deactivateFounderSafely } from '../../utils/founderProtection.js';
import AppError from '../../utils/AppError.js';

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

export {
  deactivateUser
};
