// Notification Model (TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    type: {
      type: String,
      required: true,
      enum: ['fee_warning', 'leave_status', 'receipt_status', 'assignment', 'account', 'custom']
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false
    },
    senderName: {
      type: String
    },
    senderRole: {
      type: String
    },
    link: {
      type: String
    },
    isRead: {
      type: Boolean,
      default: false
    },
    isHidden: {
      type: Boolean,
      default: false
    },
    hiddenBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    hiddenAt: {
      type: Date
    },
    batchSendId: {
      type: String
    },
    targetLabel: {
      type: String
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ isHidden: 1, userId: 1 });
notificationSchema.index({ batchSendId: 1 }, { sparse: true }); // N4-GRP1-S
// TTL index: automatically delete notifications after 180 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
