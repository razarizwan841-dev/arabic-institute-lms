// Public Routes (API_CONTRACT.md section 2, M5b Public-site backend) – no auth
import express from 'express';
import * as publicController from '../controllers/publicController.js';
import validate from '../middleware/validate.js';
import { publicGetLimiter, publicFormIpLimiter, publicFormEmailLimiter } from '../middleware/rateLimiter.js';
import asyncHandler from '../utils/asyncHandler.js';
import { createPreRegisterSchema, createContactSchema } from '../validators/adminValidator.js';

const router = express.Router();

// Public GET content for the website
router.get('/courses', publicGetLimiter, asyncHandler(publicController.getCourses));
router.get('/batches', publicGetLimiter, asyncHandler(publicController.getBatchesByLevel));
router.get('/lectures/samples', publicGetLimiter, asyncHandler(publicController.getSampleLectures));
router.get('/team', publicGetLimiter, asyncHandler(publicController.getTeam));
router.get('/reviews', publicGetLimiter, asyncHandler(publicController.getReviews));
router.get('/upcoming-batch', publicGetLimiter, asyncHandler(publicController.getUpcomingBatch));
router.get('/upcoming-batches', publicGetLimiter, asyncHandler(publicController.getUpcomingBatches));

// Public POST intake: admission inquiries + contact messages (Turnstile + rate limit)
router.post(
  '/pre-register',
  publicFormIpLimiter,
  publicFormEmailLimiter,
  validate(createPreRegisterSchema),
  asyncHandler(publicController.createPreRegister)
);

router.post(
  '/contact',
  publicFormIpLimiter,
  publicFormEmailLimiter,
  validate(createContactSchema),
  asyncHandler(publicController.createContact)
);

export default router;
