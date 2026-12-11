// Public Routes (API_CONTRACT.md section 2, M5b Public-site backend) – no auth
const express = require('express');
const publicController = require('../controllers/publicController');
const validate = require('../middleware/validate');
const { publicLimiter } = require('../middleware/rateLimiter');
const asyncHandler = require('../utils/asyncHandler');
const { createPreRegisterSchema, createContactSchema } = require('../validators/adminValidator');

const router = express.Router();

// Public GET content for the website
router.get('/courses', asyncHandler(publicController.getCourses));
router.get('/batches', asyncHandler(publicController.getBatchesByLevel));
router.get('/lectures/samples', asyncHandler(publicController.getSampleLectures));
router.get('/team', asyncHandler(publicController.getTeam));
router.get('/reviews', asyncHandler(publicController.getReviews));
router.get('/upcoming-batch', asyncHandler(publicController.getUpcomingBatch));

// Public POST intake: admission inquiries + contact messages (Turnstile + rate limit)
router.post(
  '/pre-register',
  publicLimiter,
  validate(createPreRegisterSchema),
  asyncHandler(publicController.createPreRegister)
);

router.post(
  '/contact',
  publicLimiter,
  validate(createContactSchema),
  asyncHandler(publicController.createContact)
);

module.exports = router;
