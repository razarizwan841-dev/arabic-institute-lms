// Admin Review Controller (M5b Public-site backend – Approve/Hide for public list)
import Review from '../../models/Review.js';
import AppError from '../../utils/AppError.js';

async function listReviews(req, res) {
  const reviews = await Review.find().sort({ createdAt: -1 });
  res.status(200).json({ data: reviews });
}

async function setReviewApproval(req, res, isApprovedForSite) {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { isApprovedForSite },
    { new: true }
  );
  if (!review) {
    throw new AppError('NOT_FOUND', 'Review not found', 404);
  }
  res.status(200).json({ data: review });
}

async function approveReview(req, res) {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { isApprovedForSite: true },
    { new: true }
  );
  if (!review) {
    throw new AppError('NOT_FOUND', 'Review not found', 404);
  }
  res.status(200).json({ data: review });
}

async function hideReview(req, res) {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { isApprovedForSite: false },
    { new: true }
  );
  if (!review) {
    throw new AppError('NOT_FOUND', 'Review not found', 404);
  }
  res.status(200).json({ data: review });
}

export {
  listReviews,
  approveReview,
  hideReview
};
