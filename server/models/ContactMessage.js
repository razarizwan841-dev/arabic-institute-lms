// ContactMessage Model (Naming Overrides & TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');
const { isValidEmail, EMAIL_REGEX, EMAIL_INVALID_MESSAGE } = require('../validators/emailValidator');

const contactMessageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      // STEP EMAIL-S1: strict rule (gmail.com/googlemail.com ke alawa koi gmail domain nahi)
      match: [EMAIL_REGEX, EMAIL_INVALID_MESSAGE],
      validate: {
        validator: (value) => isValidEmail(value),
        message: 'Email is not valid'
      }
    },
    phone: {
      type: String,
      trim: true
    },
    subject: {
      type: String,
      trim: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    isRead: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
contactMessageSchema.index({ isRead: 1, createdAt: -1 });

const ContactMessage = mongoose.model('ContactMessage', contactMessageSchema);

module.exports = ContactMessage;
