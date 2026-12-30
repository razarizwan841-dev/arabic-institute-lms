// Teacher Routes â€“ API_CONTRACT.md section 4
// Base path: /api/teacher   (mounted in server/routes/index.js)

import express from 'express';
const router = express.Router();

// Middleware â€“ authentication & role check (already used in index.js, but we keep it here for clarity)
import requireAuth from '../middleware/requireAuth.js';
import requireRole from '../middleware/requireRole.js';
import validate from '../middleware/validate.js';
import { ROLES } from '../config/constants.js';
import asyncHandler from '../utils/asyncHandler.js';
import { teacherLeaveDecisionSchema, teacherLeaveCreateSchema, teacherAttendanceRecordSchema, assignmentCreateSchema, submissionReviewSchema, progressCompleteSchema, bookPresignSchema, bookConfirmSchema, bookHiddenSchema, emptyBodySchema } from '../validators/mutatingValidator.js';
import { teacherListQuerySchema } from '../validators/teacherValidator.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';

// Controllers â€“ teacher dashboard implementation lives in server/controllers/teacher/dashboardController.js
import * as teacherDashboardController from '../controllers/teacher/dashboardController.js';
import * as classController from '../controllers/teacher/classController.js';
import * as batchController from '../controllers/teacher/batchController.js';
import * as leaveController from '../controllers/teacher/leaveController.js';
import * as attendanceController from '../controllers/teacher/attendanceController.js';
import * as recordingController from '../controllers/teacher/recordingController.js';
import * as progressController from '../controllers/teacher/progressController.js';
import * as studentProgressController from '../controllers/teacher/studentProgressController.js';
import * as assignmentController from '../controllers/teacher/assignmentController.js';
import * as salaryController from '../controllers/teacher/salaryController.js';
import * as studentController from '../controllers/teacher/studentController.js';
import * as bookController from '../controllers/teacher/bookController.js';
import * as notificationController from '../controllers/notificationController.js';
import * as teacherNotificationSentController from '../controllers/teacher/notificationSentController.js';
import { sendNotificationSchema } from '../validators/notificationValidator.js';

// All routes require an authenticated teacher
router.use(requireAuth);
router.use(requireRole(ROLES.TEACHER));

// 1. Dashboard
router.get('/dashboard', asyncHandler(teacherDashboardController.getDashboard));

// 2. Classes (teacherâ€™s own batches, incl. substitute batches)
router.get('/classes', asyncHandler(classController.listClasses));
router.post('/classes/:id/join', asyncHandler(classController.joinClass)); // teacher join (startUrl)

// 2b. Students & batches lists (search + pagination)
router.get('/students', validate(teacherListQuerySchema, 'query'), asyncHandler(studentController.listStudents));
router.get('/batches', validate(teacherListQuerySchema, 'query'), asyncHandler(batchController.listBatches));

// 3. Batch roster (students without contact info)
router.get('/batches/:id/roster', asyncHandler(batchController.getRoster));

// 4. Attendance sheet & record
router.get('/batches/:id/attendance', asyncHandler(attendanceController.getAttendanceSheet)); // ?date=
router.put('/batches/:id/attendance', validate(teacherAttendanceRecordSchema), asyncHandler(attendanceController.recordAttendance));

// 5. Leaves (students of teacherâ€™s batches)
router.get('/leaves', asyncHandler(leaveController.listLeaves)); // ?status=
router.patch('/leaves/:id', validate(teacherLeaveDecisionSchema), asyncHandler(leaveController.updateLeaveDecision));
router.post('/my-leave', validate(teacherLeaveCreateSchema), asyncHandler(leaveController.createMyLeave)); // leave request to admin
router.get('/my-leaves', asyncHandler(leaveController.listMyLeaves));
router.post('/my-attendance/check-in', validate(emptyBodySchema), asyncHandler(attendanceController.checkInMyAttendance));
router.get('/my-attendance', asyncHandler(attendanceController.getMyAttendance));
router.get('/recordings', asyncHandler(recordingController.listRecordings));

// 6. Progress â€“ complete lesson for a student or whole batch
router.post('/progress/complete', validate(progressCompleteSchema), asyncHandler(progressController.completeLesson));
router.get('/students/:id/progress', asyncHandler(studentProgressController.getStudentProgress));

// 7. Assignments
router.post('/assignments', validate(assignmentCreateSchema), asyncHandler(assignmentController.createAssignment));
router.get('/assignments', asyncHandler(assignmentController.listAssignments));
router.get('/assignments/:id/submissions', asyncHandler(assignmentController.getSubmissions));
router.patch('/assignments/:id/submissions/:studentId', validate(submissionReviewSchema), asyncHandler(assignmentController.updateSubmission));

// 8. Salary
// 8. Salary
router.get('/salary', asyncHandler(salaryController.getSalary));
router.get('/salary/:id/slip', asyncHandler(salaryController.getSalarySlip));
router.get('/profile/salary', asyncHandler(salaryController.getMySalaryProfile));

// 9. Books (teacher-owned; same R2 direct upload flow as admin)
router.get('/books', asyncHandler(bookController.listBooks));
router.post('/books/presign', uploadLimiter, validate(bookPresignSchema), asyncHandler(bookController.presignBook));
router.post('/books/confirm', validate(bookConfirmSchema), asyncHandler(bookController.confirmBook));
router.patch('/books/:id/hidden', validate(bookHiddenSchema), asyncHandler(bookController.setHidden));
router.delete('/books/:id', asyncHandler(bookController.deleteBook));

router.post('/notifications', validate(sendNotificationSchema), asyncHandler(notificationController.sendNotification));
router.get('/notifications/sent', asyncHandler(teacherNotificationSentController.listMySentNotifications)); // N4-RECALL1-S
router.patch('/notifications/:id/hide', asyncHandler(notificationController.recallNotification)); // N4-MOD1-S teacher recall

export default router;



