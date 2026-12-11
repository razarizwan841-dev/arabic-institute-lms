// TeamMember Model (TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');

const teamMemberSchema = new mongoose.Schema(
  {
    name: {
      en: { type: String, required: true },
      ur: { type: String, required: true },
      ar: { type: String, required: true }
    },
    roleTitle: {
      en: { type: String, required: true },
      ur: { type: String, required: true },
      ar: { type: String, required: true }
    },
    bio: {
      en: String,
      ur: String,
      ar: String
    },
    photoUrl: {
      type: String
    },
    isFounder: {
      type: Boolean,
      default: false
    },
    isVisible: {
      type: Boolean,
      default: true
    },
    order: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
teamMemberSchema.index({ isVisible: 1, order: 1 });

const TeamMember = mongoose.model('TeamMember', teamMemberSchema);

module.exports = TeamMember;
