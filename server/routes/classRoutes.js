// Class Routes – M3 (Classes & Zoom), API_CONTRACT.md sections 3-4
// Classes are Batches (Naming Overrides); attendance/leave use the Attendance model.

import express from 'express';
import validateObjectId from '../middleware/validateObjectId.js';
const router = express.Router();
router.param('id', validateObjectId('id'));

import * as classController from '../controllers/teacher/classController.js';
import requireAuth from '../middleware/requireAuth.js';
import requireRole from '../middleware/requireRole.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ROLES } from '../config/constants.js';

// Every class route requires an authenticated user.
router.use(requireAuth);

// Staff: create/list/get (students see only their own batches).
router.post('/', requireRole(ROLES.ADMIN, ROLES.TEACHER), asyncHandler(classController.createClass));
router.get('/', asyncHandler(classController.listClasses));
router.get('/:id', asyncHandler(classController.getClass));

// Student or teacher join.
router.post('/:id/join', asyncHandler(classController.joinClass));

// Teacher-only roster, attendance and leave decisions.
router.get('/:id/roster', requireRole(ROLES.ADMIN, ROLES.TEACHER), asyncHandler(classController.getRoster));
router.post('/:id/attendance', requireRole(ROLES.ADMIN, ROLES.TEACHER), asyncHandler(classController.recordAttendance));
router.post('/:id/leave', asyncHandler(classController.recordLeave));

export default router;
