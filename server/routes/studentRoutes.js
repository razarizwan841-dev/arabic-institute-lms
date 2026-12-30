// Student Routes (API_CONTRACT.md section 3 & WORKFLOW.md section 3)
import express from 'express';
import * as studentDashboardController from '../controllers/student/dashboardController.js';
import * as feeController from '../controllers/student/feeController.js';
import * as recordingController from '../controllers/student/recordingController.js';
import * as lectureController from '../controllers/student/lectureController.js';
import * as assignmentController from '../controllers/student/assignmentController.js';
import * as bookController from '../controllers/student/bookController.js';
import * as attendanceController from '../controllers/student/attendanceController.js';
import * as leaveController from '../controllers/student/leaveController.js';
import * as reviewController from '../controllers/student/reviewController.js';
import { uploadFile } from '../middleware/uploadFile.js';
import { uploadLimiter, voucherRequestLimiter, receiptUploadUserLimiter } from '../middleware/rateLimiter.js';
import validate from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { studentLeaveCreateSchema } from '../validators/mutatingValidator.js';
import {
  voucherRequestSchema,
  receiptUploadSchema,
  submitReviewSchema
} from '../validators/studentValidator.js';
import validateObjectId from '../middleware/validateObjectId.js';

const router = express.Router();
router.param('id', validateObjectId('id'));

// Dashboard
router.get('/dashboard', asyncHandler(studentDashboardController.getDashboard));

// Fee endpoints
router.get('/fees', asyncHandler(feeController.getFeeStatus));

router.post(
  '/fees/voucher',
  voucherRequestLimiter,
  validate(voucherRequestSchema),
  asyncHandler(feeController.generateVoucher)
);

router.post(
  '/fees/receipt',
  uploadLimiter,
  uploadFile('file'),
  validate(receiptUploadSchema),
  asyncHandler(feeController.submitReceipt)
);

router.get('/payments/:id/receipt', asyncHandler(feeController.getReceiptDownloadUrl));

// Recordings / lectures – list + Drive stream with HTTP Range support
router.get('/lectures', asyncHandler(lectureController.listMyLectures));
router.get('/lectures/:id/stream', asyncHandler(recordingController.streamLecture));

// Assignments – only the student's own submission is ever returned
router.get('/assignments', asyncHandler(assignmentController.listAssignments));
router.post(
  '/assignments/:id/submit',
  uploadLimiter,
  uploadFile('file'),
  asyncHandler(assignmentController.submitAssignment)
);

// Books – own level or public, signed URL only (never fileKey)
router.get('/books', asyncHandler(bookController.listBooks));
router.get('/books/:id/download', asyncHandler(bookController.downloadBook));

// Attendance – own history and totals only
router.get('/attendance', asyncHandler(attendanceController.getMyAttendance));

// Leaves – student request + own list
router.post('/leaves', validate(studentLeaveCreateSchema), asyncHandler(leaveController.createMyLeave));
router.get('/leaves', asyncHandler(leaveController.listMyLeaves));

// Reviews – student submit
router.post('/reviews', validate(submitReviewSchema), asyncHandler(reviewController.submitReview));

export default router;
