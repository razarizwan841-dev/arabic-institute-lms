// Main API Router (API_CONTRACT.md)
import express from 'express';
import authRoutes from './authRoutes.js';
import studentRoutes from './studentRoutes.js';
import adminRoutes from './adminRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import jobRoutes from './jobRoutes.js';
import * as authController from '../controllers/authController.js';
import requireAuth from '../middleware/requireAuth.js';
import requireRole from '../middleware/requireRole.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ROLES 
  
} from '../config/constants.js';

const router = express.Router();

// Mount Auth routes on /api/auth
router.use('/auth', authRoutes);

// Staff email change route from API_CONTRACT.md section 1 & AUTH_OTP_SPEC.md section 11
router.patch(
  '/admin/teachers/:id/email',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.FOUNDER),
  asyncHandler(authController.changeStaffEmail)
);

// Mount Student routes on /api/student (role student)
router.use('/student', requireAuth, requireRole(ROLES.STUDENT), studentRoutes);

// Mount Admin routes on /api/admin (roles admin & founder)
router.use('/admin', requireAuth, requireRole(ROLES.ADMIN), adminRoutes);

// Mount Teacher routes on /api/teacher (role teacher)
import teacherRoutes from './teacherRoutes.js';
router.use('/teacher', requireAuth, requireRole(ROLES.TEACHER), teacherRoutes);

// Shared notifications routes on /api/notifications (any authenticated user)
router.use('/notifications', notificationRoutes);

// Jobs routes on /api/jobs
router.use('/jobs', jobRoutes);

// Class routes for M3 (Classes & Zoom) – auth/roles enforced in classRoutes.
import classRoutes from './classRoutes.js';
router.use('/classes', classRoutes);

import founderRoutes from './founderRoutes.js';
router.use('/founder', requireAuth, requireRole(ROLES.FOUNDER), founderRoutes);

// Public routes on /api/public (no auth) – M5b Public-site backend
import publicRoutes from './publicRoutes.js';
router.use('/public', publicRoutes);

// Health check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    data: {
      status: 'ok',
      timestamp: new Date().toISOString()
    }
  });
});

export default router;
