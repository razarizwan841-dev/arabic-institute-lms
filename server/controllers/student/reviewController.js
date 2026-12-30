// Student Review Controller (API_CONTRACT.md section 3, M5b)
import { Review } from '../../models/index.js';
import AppError from '../../utils/AppError.js';
import * as notificationService from '../../services/notificationService.js';

// POST /api/student/reviews
async function submitReview(req, res) {
  const rating = req.body.rating !== undefined ? Number(req.body.rating) : 5;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError('VALIDATION', 'Invalid rating', 400, [
      { field: 'rating', message: 'Must be between 1 and 5' }
    ]);
  }

  const comment = String(req.body.comment || '').trim();
  if (!comment) {
    throw new AppError('VALIDATION', 'Comment is required', 400, [
      { field: 'comment', message: 'Required' }
    ]);
  }

  // STEP REVIEWS-STATUS – naya review hamesha pending + site par hidden
  const review = await Review.create({
    userId: req.user._id,
    studentName: req.user.name,
    rating,
    comment,
    isApprovedForSite: false,
    status: 'pending'
  });

  try {
    await notificationService.notifyAdmins({
      title: 'New student feedback',
      message: `${req.user.name || 'A student'} submitted feedback (${rating}/5).`,
      type: 'custom',
      link: '/admin/reviews'
    });
  } catch (err) {
    console.error('[REVIEW NOTIFY ERROR]', err);
  }

  res.status(201).json({
    data: {
      id: review._id,
      rating: review.rating,
      comment: review.comment,
      isApprovedForSite: review.isApprovedForSite
    }
  });
}

export {
  submitReview
};