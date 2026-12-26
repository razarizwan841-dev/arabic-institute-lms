// Public Routes (API_CONTRACT.md section 2, M5b Public-site backend) – no auth
import express from 'express';
import * as publicController from '../controllers/publicController.js';
import validate from '../middleware/validate.js';
import { publicLimiter } from '../middleware/rateLimiter.js';
import asyncHandler from '../utils/asyncHandler.js';
import { createPreRegisterSchema, createContactSchema } from '../validators/adminValidator.js';

const router = express.Router();

// Public GET content for the website
router.get('/courses', asyncHandler(publicController.getCourses));
router.get('/batches', asyncHandler(publicController.getBatchesByLevel));
router.get('/lectures/samples', asyncHandler(publicController.getSampleLectures));
router.get('/team', asyncHandler(publicController.getTeam));
router.get('/reviews', asyncHandler(publicController.getReviews));
router.get('/upcoming-batch', asyncHandler(publicController.getUpcomingBatch));
router.get('/upcoming-batches', asyncHandler(publicController.getUpcomingBatches));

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

export default router;
