// Founder Routes (M5a) – API_CONTRACT.md section 7 & WORKFLOW.md section 6
const express = require("express");
const router = express.Router();
const requireAuth = require("../middleware/requireAuth");
const requireRole = require("../middleware/requireRole");
const requireReauth = require("../middleware/requireReauth");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");
const { ROLES } = require("../config/constants");
const founderDashboardController = require("../controllers/founder/dashboardController");
const founderStaffController = require("../controllers/founder/staffController");
const founderPayrollController = require("../controllers/founder/payrollController");
const {
  createStaffSchema,
  createFounderTeacherSchema,
  setTeacherSalarySchema,
  generatePayrollSchema,
  updatePayrollSchema,
} = require("../validators/founderValidator");

router.use(requireAuth);
router.use(requireRole(ROLES.FOUNDER));

// Executive dashboard
router.get(
  "/dashboard",
  asyncHandler(founderDashboardController.getFounderDashboard),
);

// R2-S1 – Cloudflare R2 free-tier usage (storage, Class A, Class B)
router.get("/storage", asyncHandler(founderDashboardController.getStorage));

// Admin accounts (new names). /staff paths are kept as temporary aliases for the old client.
router.get("/admins", asyncHandler(founderStaffController.listAdmins));
router.post(
  ["/admins", "/staff"],
  requireReauth,
  validate(createStaffSchema),
  asyncHandler(founderStaffController.createAdmin),
);
router.patch(
  ["/admins/:id/suspend", "/staff/:id/suspend"],
  requireReauth,
  asyncHandler(founderStaffController.suspendAdmin),
);
router.patch(
  "/admins/:id/activate",
  requireReauth,
  asyncHandler(founderStaffController.activateAdmin),
);
router.delete(
  ["/admins/:id", "/staff/:id"],
  requireReauth,
  asyncHandler(founderStaffController.deleteAdmin),
);

// Old list alias (GET /staff) – same handler
router.get("/staff", asyncHandler(founderStaffController.listAdmins));

// Teacher payroll: teacher creation with salary, salary update, payroll generate/list/update/pay
router.get("/teachers", asyncHandler(founderStaffController.getTeachers));
router.post(
  "/teachers",
  requireReauth,
  validate(createFounderTeacherSchema),
  asyncHandler(founderStaffController.createTeacher),
);
router.patch(
  "/teachers/:id/salary",
  requireReauth,
  validate(setTeacherSalarySchema),
  asyncHandler(founderPayrollController.setTeacherSalary),
);
router.post(
  "/payroll/generate",
  validate(generatePayrollSchema),
  asyncHandler(founderPayrollController.generatePayroll),
);
router.get("/payroll", asyncHandler(founderPayrollController.getPayroll));
router.patch(
  "/payroll/:id",
  validate(updatePayrollSchema),
  asyncHandler(founderPayrollController.updatePayroll),
);
router.post(
  "/payroll/:id/pay",
  asyncHandler(founderPayrollController.markPaid),
);

module.exports = router;
