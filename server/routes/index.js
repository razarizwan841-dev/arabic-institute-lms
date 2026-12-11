// Main API Router (API_CONTRACT.md)
const express = require('express');
const authRoutes = require('./authRoutes');
const studentRoutes = require('./studentRoutes');
const adminRoutes = require('./adminRoutes');
const notificationRoutes = require('./notificationRoutes');
const jobRoutes = require('./jobRoutes');
const authController = require('../controllers/authController');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/constants');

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
router.use('/teacher', requireAuth, requireRole(ROLES.TEACHER), require('./teacherRoutes'));

// Shared notifications routes on /api/notifications (any authenticated user)
router.use('/notifications', notificationRoutes);

// Jobs routes on /api/jobs
router.use('/jobs', jobRoutes);

// Class routes for M3 (Classes & Zoom) – auth/roles enforced in classRoutes.
const classRoutes = require('./classRoutes');
router.use('/classes', classRoutes);

const founderRoutes = require('./founderRoutes');
router.use('/founder', requireAuth, requireRole(ROLES.FOUNDER), founderRoutes);

// Public routes on /api/public (no auth) – M5b Public-site backend
const publicRoutes = require('./publicRoutes');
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

module.exports = router;
