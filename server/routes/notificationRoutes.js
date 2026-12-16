// Notification Routes (API_CONTRACT.md section 5)
import express from 'express';
import * as notificationController from '../controllers/notificationController.js';
import requireAuth from '../middleware/requireAuth.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', asyncHandler(notificationController.getNotifications));
router.patch('/:id/read', asyncHandler(notificationController.markAsRead));
router.post('/read-all', asyncHandler(notificationController.markAllAsRead));

export default router;
