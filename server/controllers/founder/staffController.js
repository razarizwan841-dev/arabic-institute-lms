// Founder Admins Controller (M5a) – API_CONTRACT.md section 7 & WORKFLOW.md section 6
const { User } = require("../../models");
const { ROLES, ACCOUNT_STATUS } = require("../../config/constants");
const { deactivateFounderSafely } = require("../../utils/founderProtection");
const sessionService = require("../../services/sessionService");
const {
  getPagination,
  formatPaginatedResponse,
} = require("../../utils/pagination");
const AppError = require("../../utils/AppError");

// GET /api/founder/teachers – list teachers (founder only, includes monthlySalary)
async function getTeachers(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { role: ROLES.TEACHER };

  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim(), "i");
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .select(
        "name email role teacherProfile.specialization teacherProfile.teachingModes teacherProfile.monthlySalary",
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.status(200).json(formatPaginatedResponse(items, total, page, limit));
}

// GET /api/founder/admins – list admin accounts (admin role only)
async function listAdmins(req, res) {
  const admins = await User.find({ role: ROLES.ADMIN })
    .select("name email phone role accountStatus createdAt")
    .sort({ createdAt: -1 })
    .lean();

  const data = admins.map((member) => ({
    id: String(member._id),
    name: member.name,
    email: member.email,
    phone: member.phone,
    role: member.role,
    accountStatus: member.accountStatus,
    createdAt: member.createdAt,
  }));

  res.status(200).json({ data });
}

// POST /api/founder/admins – create a new admin account (X-Reauth protected)
async function createAdmin(req, res) {
  const { name, email, phone } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError("ACCOUNT_EXISTS", "Admin email is already in use", 409);
  }

  const admin = await User.create({
    email,
    role: ROLES.ADMIN,
    name,
    phone,
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true,
  });

  res.status(201).json({
    data: {
      id: admin._id,
      name,
      email,
      role: admin.role,
    },
  });
}

// POST /api/founder/teachers – create a teacher with monthlySalary (X-Reauth protected)
async function createTeacher(req, res) {
  const { name, email, phone, specialization, teachingModes, monthlySalary } =
    req.body;

  const existingTeacher = await User.findOne({ email });
  if (existingTeacher) {
    throw new AppError(
      "ACCOUNT_EXISTS",
      "Teacher email is already in use",
      409,
    );
  }

  const teacher = await User.create({
    email,
    role: ROLES.TEACHER,
    name,
    phone,
    teacherProfile: {
      specialization,
      teachingModes: teachingModes || [],
      monthlySalary: monthlySalary || 0,
    },
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true,
  });

  res.status(201).json({
    data: {
      id: teacher._id,
      name,
      email,
      monthlySalary: teacher.teacherProfile
        ? teacher.teacherProfile.monthlySalary
        : 0,
    },
  });
}

// PATCH /api/founder/admins/:id/suspend – suspend an admin (X-Reauth protected)
async function suspendAdmin(req, res) {
  const admin = await User.findById(req.params.id);
  if (!admin) {
    throw new AppError("NOT_FOUND", "Admin not found", 404);
  }

  if (admin.role === ROLES.FOUNDER) {
    const activeFounders = await User.countDocuments({
      role: ROLES.FOUNDER,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      _id: { $ne: admin._id },
    });
    if (activeFounders < 1) {
      throw new AppError(
        "FORBIDDEN",
        "Cannot suspend the last active founder",
        403,
      );
    }
  }

  admin.accountStatus = ACCOUNT_STATUS.SUSPENDED;
  await admin.save();
  await sessionService.revokeAllUserSessions(admin._id, "account_suspended");

  res.status(200).json({
    data: {
      id: admin._id,
      accountStatus: admin.accountStatus,
    },
  });
}

// PATCH /api/founder/admins/:id/activate – reactivate a suspended admin (X-Reauth protected)
// Sessions wapas nahi hote; user ko dobara login karna hoga.
async function activateAdmin(req, res) {
  const admin = await User.findById(req.params.id);
  if (!admin || admin.role !== ROLES.ADMIN) {
    throw new AppError("NOT_FOUND", "Admin not found", 404);
  }

  admin.accountStatus = ACCOUNT_STATUS.ACTIVE;
  await admin.save();

  res.status(200).json({
    data: {
      id: admin._id,
      accountStatus: admin.accountStatus,
    },
  });
}

// DELETE /api/founder/admins/:id – soft delete an admin (X-Reauth protected, last founder protected)
async function deleteAdmin(req, res) {
  const admin = await deactivateFounderSafely(req.params.id);

  res.status(200).json({
    data: {
      id: admin._id,
      accountStatus: admin.accountStatus,
    },
  });
}

module.exports = {
  getTeachers,
  listAdmins,
  createAdmin,
  createTeacher,
  suspendAdmin,
  activateAdmin,
  deleteAdmin,
};
