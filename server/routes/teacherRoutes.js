// Teacher Routes – API_CONTRACT.md section 4
// Base path: /api/teacher   (mounted in server/routes/index.js)

import express from 'express';
const router = express.Router();

// Middleware – authentication & role check (already used in index.js, but we keep it here for clarity)
import requireAuth from '../middleware/requireAuth.js';
import requireRole from '../middleware/requireRole.js';
import validate from '../middleware/validate.js';
import { ROLES } from '../config/constants.js';
import asyncHandler from '../utils/asyncHandler.js';
import { teacherListQuerySchema } from '../validators/teacherValidator.js';

// Controllers – teacher dashboard implementation lives in server/controllers/teacher/dashboardController.js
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
import * as notificationController from '../controllers/notificationController.js';
import * as teacherNotificationSentController from '../controllers/teacher/notificationSentController.js';
import { sendNotificationSchema } from '../validators/notificationValidator.js';

// All routes require an authenticated teacher
router.use(requireAuth);
router.use(requireRole(ROLES.TEACHER));

// 1. Dashboard
router.get('/dashboard', asyncHandler(teacherDashboardController.getDashboard));

// 2. Classes (teacher’s own batches, incl. substitute batches)
router.get('/classes', asyncHandler(classController.listClasses));
router.post('/classes/:id/join', asyncHandler(classController.joinClass)); // teacher join (startUrl)

// 2b. Students & batches lists (search + pagination)
router.get('/students', validate(teacherListQuerySchema, 'query'), asyncHandler(studentController.listStudents));
router.get('/batches', validate(teacherListQuerySchema, 'query'), asyncHandler(batchController.listBatches));

// 3. Batch roster (students without contact info)
router.get('/batches/:id/roster', asyncHandler(batchController.getRoster));

// 4. Attendance sheet & record
router.get('/batches/:id/attendance', asyncHandler(attendanceController.getAttendanceSheet)); // ?date=
router.put('/batches/:id/attendance', asyncHandler(attendanceController.recordAttendance));

// 5. Leaves (students of teacher’s batches)
router.get('/leaves', asyncHandler(leaveController.listLeaves)); // ?status=
router.patch('/leaves/:id', asyncHandler(leaveController.updateLeaveDecision));
router.post('/my-leave', asyncHandler(leaveController.createMyLeave)); // leave request to admin
router.get('/my-attendance', asyncHandler(attendanceController.getMyAttendance));
router.get('/recordings', asyncHandler(recordingController.listRecordings));

// 6. Progress – complete lesson for a student or whole batch
router.post('/progress/complete', asyncHandler(progressController.completeLesson));
router.get('/students/:id/progress', asyncHandler(studentProgressController.getStudentProgress));

// 7. Assignments
router.post('/assignments', asyncHandler(assignmentController.createAssignment));
router.get('/assignments', asyncHandler(assignmentController.listAssignments));
router.get('/assignments/:id/submissions', asyncHandler(assignmentController.getSubmissions));
router.patch('/assignments/:id/submissions/:studentId', asyncHandler(assignmentController.updateSubmission));

// 8. Salary
router.get('/salary', asyncHandler(salaryController.getSalary));
router.get('/salary/:id/slip', asyncHandler(salaryController.getSalarySlip));
router.get('/profile/salary', asyncHandler(salaryController.getMySalaryProfile));

router.post('/notifications', validate(sendNotificationSchema), asyncHandler(notificationController.sendNotification));
router.get('/notifications/sent', asyncHandler(teacherNotificationSentController.listMySentNotifications)); // N4-RECALL1-S
router.patch('/notifications/:id/hide', asyncHandler(notificationController.recallNotification)); // N4-MOD1-S teacher recall

export default router;
