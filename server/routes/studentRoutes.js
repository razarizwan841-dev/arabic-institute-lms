// Student Routes (API_CONTRACT.md section 3 & WORKFLOW.md section 3)
const express = require('express');
const studentDashboardController = require('../controllers/student/dashboardController');
const feeController = require('../controllers/student/feeController');
const recordingController = require('../controllers/student/recordingController');
const lectureController = require('../controllers/student/lectureController');
const assignmentController = require('../controllers/student/assignmentController');
const bookController = require('../controllers/student/bookController');
const attendanceController = require('../controllers/student/attendanceController');
const leaveController = require('../controllers/student/leaveController');
const reviewController = require('../controllers/student/reviewController');
const { uploadFile } = require('../middleware/uploadFile');
const { uploadLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const {
  voucherRequestSchema,
  receiptUploadSchema,
  submitReviewSchema
} = require('../validators/studentValidator');

const router = express.Router();

// Dashboard
router.get('/dashboard', asyncHandler(studentDashboardController.getDashboard));

// Fee endpoints
router.get('/fees', asyncHandler(feeController.getFeeStatus));

router.post(
  '/fees/voucher',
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
router.post('/leaves', asyncHandler(leaveController.createMyLeave));
router.get('/leaves', asyncHandler(leaveController.listMyLeaves));

// Reviews – student submit
router.post('/reviews', validate(submitReviewSchema), asyncHandler(reviewController.submitReview));

module.exports = router;
