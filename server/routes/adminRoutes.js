// Admin Routes (API_CONTRACT.md section 6 & WORKFLOW.md section 5)
import express from 'express';
import * as studentController from '../controllers/admin/studentController.js';
import * as adminDashboardController from '../controllers/admin/dashboardController.js';
import * as adminTeacherController from '../controllers/admin/teacherController.js';
import * as batchController from '../controllers/admin/batchController.js';
import * as paymentController from '../controllers/admin/paymentController.js';
import * as settingController from '../controllers/admin/settingController.js';
import * as bookController from '../controllers/admin/bookController.js';
import * as userController from '../controllers/admin/userController.js';
import * as upcomingBatchController from '../controllers/admin/upcomingBatchController.js';
import * as admissionInquiryController from '../controllers/admin/admissionInquiryController.js';
import * as teamController from '../controllers/admin/teamController.js';
import * as reviewController from '../controllers/admin/reviewController.js';
import * as contactMessageController from '../controllers/admin/contactMessageController.js';
import * as notificationController from '../controllers/notificationController.js';
import * as notificationModerationController from '../controllers/admin/notificationModerationController.js';
import { sendNotificationSchema } from '../validators/notificationValidator.js';
import * as leaveController from '../controllers/admin/leaveController.js';
import * as attendanceController from '../controllers/admin/attendanceController.js';
import * as recordingController from '../controllers/admin/recordingController.js';
import * as levelController from '../controllers/admin/levelController.js';
import validate from '../middleware/validate.js';
import requireReauth from '../middleware/requireReauth.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';
import {
  emptyBodySchema, contactMessageReadSchema, admissionInquiryStatusSchema,
  upcomingBatchCreateSchema, upcomingBatchUpdateSchema, upcomingBatchHiddenSchema,
  teamMemberCreateSchema, teamMemberUpdateSchema,
  bookPresignSchema, bookConfirmSchema, bookHiddenSchema,
  reviewVideoPresignSchema, reviewVideoConfirmSchema
} from '../validators/mutatingValidator.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  updateStudentSchema,
  lockStudentSchema,
  rejectPaymentSchema,
  updateSettingsSchema,
  createTeacherSchema,
  updateTeacherSchema,
  scheduleSchema,
  addCancelledDateSchema,
  addSubstitutionSchema,
  updateBatchNameSchema,
  updateBatchAssignmentSchema,
  teacherStatusSchema,
  listAdmissionInquiriesSchema
} from '../validators/adminValidator.js';

const router = express.Router();

// 1. Dashboard (5 cards)
router.get('/dashboard', asyncHandler(adminDashboardController.getAdminDashboard));

// Levels (admin only)
router.get('/levels', asyncHandler(levelController.listLevels));

// 2. Teacher management (admin cannot set monthlySalary – founder only)
router.get('/teachers/options', asyncHandler(adminTeacherController.listTeacherOptions)); // N4-TGT2
// ATS-S1 – teacher-wise batch summary (static path must stay before /teachers/:id)
router.get('/teachers/summary', asyncHandler(adminTeacherController.getTeacherSummary));
router.get('/teachers', asyncHandler(adminTeacherController.getTeachers));
router.get('/teachers/:id', asyncHandler(adminTeacherController.getTeacherById));
router.post('/teachers', validate(createTeacherSchema), asyncHandler(adminTeacherController.createTeacher));
router.patch('/teachers/:id', validate(updateTeacherSchema), asyncHandler(adminTeacherController.updateTeacher));
// STEP TEACHER-STATUS – active/suspended toggle (teacher-only, reauth required)
router.patch(
  '/teachers/:id/status',
  validate(teacherStatusSchema),
  requireReauth,
  asyncHandler(adminTeacherController.setTeacherStatus)
);

// 3. User account actions (soft deactivate; admin can only deactivate own account)
router.patch('/users/:id/deactivate', requireReauth, asyncHandler(userController.deactivateUser));

// N4-UX2 – Admin options for notify dropdowns (must be before /students/:id)
router.get('/batches', asyncHandler(batchController.listActiveBatches));
router.get('/students/options', asyncHandler(studentController.listStudentOptions));

// SCH2 – Batch schedule + cancellations + substitutions
// (admin mount already applies requireAuth + requireRole(ADMIN); no reauth required)
router.patch(
  '/batches/:id/schedule',
  validate(scheduleSchema),
  asyncHandler(batchController.updateBatchSchedule)
);
router.post(
  '/batches/:id/cancelled-dates',
  validate(addCancelledDateSchema),
  asyncHandler(batchController.addCancelledDate)
);
router.post(
  '/batches/:id/substitutions',
  validate(addSubstitutionSchema),
  asyncHandler(batchController.addSubstitution)
);
// O2O-1 – admin rename (a custom name turns off auto naming)
router.patch(
  '/batches/:id/name',
  validate(updateBatchNameSchema),
  asyncHandler(batchController.updateBatchName)
);
// BT-S1 – admin teacher/students assignment (no reauth, same as the schedule routes)
router.patch(
  '/batches/:id/assignment',
  validate(updateBatchAssignmentSchema),
  asyncHandler(batchController.updateBatchAssignment)
);

// 4. Student management
router.get('/students', asyncHandler(studentController.getStudents));
router.get('/students/:id', asyncHandler(studentController.getStudentById));
router.patch('/students/:id', validate(updateStudentSchema), asyncHandler(studentController.updateStudent));
router.patch('/students/:id/lock', validate(lockStudentSchema), asyncHandler(studentController.toggleLock));

// 5. Fee Payments & Receipts
router.get('/payments', asyncHandler(paymentController.getPayments));
router.get('/payments/:id/receipt', asyncHandler(paymentController.getReceiptDownloadUrl));
router.post('/payments/:id/approve', requireReauth, asyncHandler(paymentController.approvePayment));
router.post('/payments/:id/reject', requireReauth, validate(rejectPaymentSchema), asyncHandler(paymentController.rejectPayment));

// 6. Settings (Payment methods and grace days)
router.get('/settings', asyncHandler(settingController.getSettings));
router.put('/settings', validate(updateSettingsSchema), asyncHandler(settingController.updateSettings));

// 7. Leaves (admin approve/reject; override needs X-Reauth + reason)
router.get('/leaves', asyncHandler(leaveController.listLeaves));
router.patch('/leaves/:id', requireReauth, asyncHandler(leaveController.updateLeaveDecision));

// 8. Attendance (admin view for a batch)
router.get('/batches/:id/attendance', asyncHandler(attendanceController.getBatchAttendance));

// 9. Recordings (admin view, optional batchId filter)
router.get('/recordings', asyncHandler(recordingController.listRecordings));

// 9. Books (R2-S1 – direct R2 upload: presign -> browser PUT -> confirm; PDF, max 100 MB)
router.get('/books', asyncHandler(bookController.listBooks));
router.post('/books/presign', uploadLimiter, validate(bookPresignSchema), asyncHandler(bookController.presignBook));
router.post('/books/confirm', validate(bookConfirmSchema), asyncHandler(bookController.confirmBook));
router.patch('/books/:id/hidden', validate(bookHiddenSchema), asyncHandler(bookController.setHidden));
router.delete('/books/:id', asyncHandler(bookController.deleteBook));

// 8. Public-site content admin (M5b Public-site backend)
router.get('/upcoming-batches', asyncHandler(upcomingBatchController.listUpcomingBatches));
router.get('/upcoming-batches/:id', asyncHandler(upcomingBatchController.getUpcomingBatch));
router.post('/upcoming-batches', validate(upcomingBatchCreateSchema), asyncHandler(upcomingBatchController.createUpcomingBatch));
router.patch('/upcoming-batches/:id/hidden', validate(upcomingBatchHiddenSchema), asyncHandler(upcomingBatchController.setUpcomingBatchHidden));
router.patch('/upcoming-batches/:id', validate(upcomingBatchUpdateSchema), asyncHandler(upcomingBatchController.updateUpcomingBatch));
router.delete('/upcoming-batches/:id', asyncHandler(upcomingBatchController.deleteUpcomingBatch));

router.get(
  '/admission-inquiries',
  validate(listAdmissionInquiriesSchema, 'query'),
  asyncHandler(admissionInquiryController.listAdmissionInquiries)
);
router.patch('/admission-inquiries/:id/status', validate(admissionInquiryStatusSchema), asyncHandler(admissionInquiryController.updateAdmissionInquiryStatus));

router.get('/team-members', asyncHandler(teamController.listTeamMembers));
router.get('/team-members/:id', asyncHandler(teamController.getTeamMember));
router.post('/team-members', validate(teamMemberCreateSchema), asyncHandler(teamController.createTeamMember));
router.patch('/team-members/:id', validate(teamMemberUpdateSchema), asyncHandler(teamController.updateTeamMember));
router.delete('/team-members/:id', asyncHandler(teamController.deleteTeamMember));

router.get('/reviews', asyncHandler(reviewController.listReviews));
router.get('/reviews/video/usage', asyncHandler(reviewController.getVideoUsage));
router.post('/reviews/video/presign', uploadLimiter, validate(reviewVideoPresignSchema), asyncHandler(reviewController.presignVideoReview));
router.post('/reviews/video/confirm', validate(reviewVideoConfirmSchema), asyncHandler(reviewController.confirmVideoReview));
router.post('/reviews/:id/approve', validate(emptyBodySchema), asyncHandler(reviewController.approveReview));
router.post('/reviews/:id/hide', validate(emptyBodySchema), asyncHandler(reviewController.hideReview));
router.delete('/reviews/:id', asyncHandler(reviewController.deleteReview));

router.get('/contact-messages', asyncHandler(contactMessageController.listContactMessages));
router.patch('/contact-messages/:id', validate(contactMessageReadSchema), asyncHandler(contactMessageController.setContactMessageRead));

router.post('/notifications', validate(sendNotificationSchema), asyncHandler(notificationController.sendNotification));

// N4-MOD1-S – Admin notification moderation (sent log + hide/unhide/delete)
router.get('/notifications/sent', asyncHandler(notificationModerationController.listSentNotifications));
router.patch('/notifications/:id/hide', asyncHandler(notificationModerationController.hideNotification));
router.patch('/notifications/:id/unhide', asyncHandler(notificationModerationController.unhideNotification));
router.delete('/notifications/:id', requireReauth, asyncHandler(notificationModerationController.deleteNotification));

export default router;
