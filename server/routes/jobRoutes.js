// Jobs Routes (API_CONTRACT.md section 8)
import express from 'express';
import { executeDailyJob } from '../jobs/dailyJob.js';
import AppError from '../utils/AppError.js';

const router = express.Router();

// POST /api/jobs/daily - Triggered by cron-job.org with Bearer JOBS_SECRET
router.post('/daily', (req, res, next) => {
  const authHeader = req.headers.authorization;
  const jobsSecret = process.env.JOBS_SECRET;

  // Acceptance test 9: Daily job without the correct bearer secret sends nothing
  if (!authHeader || !authHeader.startsWith('Bearer ') || !jobsSecret) {
    return next(new AppError('UNAUTHENTICATED', 'Missing or invalid jobs authorization bearer token', 401));
  }

  const token = authHeader.split(' ')[1];
  if (token !== jobsSecret) {
    return next(new AppError('UNAUTHENTICATED', 'Invalid jobs authorization secret', 401));
  }

  // Returns 202 immediately, performs tasks in the background (API_CONTRACT.md section 8)
  res.status(202).json({
    data: {
      message: 'Daily maintenance job accepted and running in background'
    }
  });

  // Execute job asynchronously in background
  setImmediate(async () => {
    try {
      await executeDailyJob();
    } catch (err) {
      console.error('[DAILY JOB FATAL ERROR]', err);
    }
  });
});

export default router;
