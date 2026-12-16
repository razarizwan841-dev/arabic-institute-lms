// Review Model (Naming Overrides & TECHNICAL_STANDARDS.md section 4)
import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    studentName: {
      type: String,
      required: true,
      trim: true
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: 5
    },
    comment: {
      type: String,
      required: true,
      trim: true
    },
    isApprovedForSite: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
reviewSchema.index({ isApprovedForSite: 1, createdAt: -1 });

const Review = mongoose.model('Review', reviewSchema);

export default Review;
