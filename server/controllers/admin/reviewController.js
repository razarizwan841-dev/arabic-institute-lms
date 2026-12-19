// Admin Review Controller (M5b Public-site backend – Approve/Hide for public list)
// STEP REVIEWS-STATUS – approve/hide ab `status` bhi set karte hain.
// isApprovedForSite public site ke liye waisa hi rehta hai (public query
// sirf isApprovedForSite: true par hi chalti hai – koi change nahi).
import Review from '../../models/Review.js';
import AppError from '../../utils/AppError.js';

// Full docs -> response mein `status` schema field ki wajah se khud shamil ho jata hai
// (existing fields waise hi: _id, userId, studentName, rating, comment,
//  isApprovedForSite, status, createdAt, updatedAt, __v).
async function listReviews(req, res) {
  const reviews = await Review.find().sort({ createdAt: -1 });
  res.status(200).json({ data: reviews });
}

async function setReviewApproval(req, res, isApprovedForSite) {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { isApprovedForSite, status: isApprovedForSite ? 'approved' : 'hidden' },
    { new: true }
  );
  if (!review) {
    throw new AppError('NOT_FOUND', 'Review not found', 404);
  }
  res.status(200).json({ data: review });
}

// Approve = public list mein approve; yehi call "unhide" ke liye bhi hai
// (hidden -> approve -> status 'approved' + isApprovedForSite true).
async function approveReview(req, res) {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { status: 'approved', isApprovedForSite: true },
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
    { status: 'hidden', isApprovedForSite: false },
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
