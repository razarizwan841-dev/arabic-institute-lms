// Teacher Routes – API_CONTRACT.md section 4
// Base path: /api/teacher   (mounted in server/routes/index.js)

const express = require('express');
const router = express.Router();

// Middleware – authentication & role check (already used in index.js, but we keep it here for clarity)
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { ROLES } = require('../config/constants');
const asyncHandler = require('../utils/asyncHandler');
const { teacherListQuerySchema } = require('../validators/teacherValidator');

// Controllers – teacher dashboard implementation lives in server/controllers/teacher/dashboardController.js
const teacherDashboardController = require('../controllers/teacher/dashboardController');
const classController = require('../controllers/teacher/classController');
const batchController = require('../controllers/teacher/batchController');
const leaveController = require('../controllers/teacher/leaveController');
const attendanceController = require('../controllers/teacher/attendanceController');
const recordingController = require('../controllers/teacher/recordingController');
const progressController = require('../controllers/teacher/progressController');
const studentProgressController = require('../controllers/teacher/studentProgressController');
const assignmentController = require('../controllers/teacher/assignmentController');
const salaryController = require('../controllers/teacher/salaryController');
const studentController = require('../controllers/teacher/studentController');
const notificationController = require('../controllers/notificationController');
const teacherNotificationSentController = require('../controllers/teacher/notificationSentController');
const { sendNotificationSchema } = require('../validators/notificationValidator');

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

module.exports = router;
