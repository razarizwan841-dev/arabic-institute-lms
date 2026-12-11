// Notification Routes (API_CONTRACT.md section 5)
const express = require('express');
const notificationController = require('../controllers/notificationController');
const requireAuth = require('../middleware/requireAuth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.use(requireAuth);

router.get('/', asyncHandler(notificationController.getNotifications));
router.patch('/:id/read', asyncHandler(notificationController.markAsRead));
router.post('/read-all', asyncHandler(notificationController.markAllAsRead));

module.exports = router;
