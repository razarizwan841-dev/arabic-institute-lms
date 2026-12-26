// UpcomingBatch Model (TECHNICAL_STANDARDS.md section 4)
import mongoose from 'mongoose';

const upcomingBatchSchema = new mongoose.Schema(
  {
    title: {
      en: { type: String, required: true },
      ur: { type: String, required: true },
      ar: { type: String, required: true }
    },
    levelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Level'
    },
    startDate: {
      type: Date,
      required: true
    },
    isActive: {
      type: Boolean,
      default: true
    },
    isHidden: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
upcomingBatchSchema.index({ isActive: 1, startDate: 1 });
upcomingBatchSchema.index({ isHidden: 1, startDate: 1 });

const UpcomingBatch = mongoose.model('UpcomingBatch', upcomingBatchSchema);

export default UpcomingBatch;
