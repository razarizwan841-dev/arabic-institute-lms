// Founder Routes (M5a) – API_CONTRACT.md section 7 & WORKFLOW.md section 6
import express from 'express';
import validateObjectId from '../middleware/validateObjectId.js';
const router = express.Router();
router.param('id', validateObjectId('id'));
import requireAuth from '../middleware/requireAuth.js';
import requireRole from '../middleware/requireRole.js';
import requireReauth from '../middleware/requireReauth.js';
import validate from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ROLES } from '../config/constants.js';
import * as founderDashboardController from '../controllers/founder/dashboardController.js';
import * as founderStaffController from '../controllers/founder/staffController.js';
import * as founderPayrollController from '../controllers/founder/payrollController.js';
import {
  createStaffSchema,
  createFounderTeacherSchema,
  setTeacherSalarySchema,
  generatePayrollSchema,
  updatePayrollSchema,
} from '../validators/founderValidator.js';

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

export default router;
