// assignmentController.js – Teacher assignment endpoints (API_CONTRACT.md §4 & M4a)
// All responses follow TECHNICAL_STANDARDS.md error shape via AppError.

import Assignment from '../../models/Assignment.js';
import { ASSIGNMENT_SUBMISSION_STATUS } from '../../config/constants.js';
import AppError from '../../utils/AppError.js';
import * as notificationService from '../../services/notificationService.js';

/** ---------------------------------------------------------------
 * POST /assignments – create a new assignment (teacher only)
 * Body: { title, details, targetType, targetId, dueDate, fileKey? }
 * Returns the created assignment (data).
 * --------------------------------------------------------------- */
export const createAssignment = async (req, res, next) => {
  try {
    const { title, details, targetType, targetId, dueDate, fileKey } = req.body;
    // Basic validation – required fields
    if (!title || !details || !targetType || !targetId || !dueDate) {
      return next(new AppError('VALIDATION', 'Missing required assignment fields', 400));
    }
    const assignment = await Assignment.create({
      teacherId: req.user._id,
      title,
      details,
      targetType,
      targetId,
      dueDate,
      fileKey,
    });
    res.status(201).json({ data: { id: assignment._id, ...assignment.toObject() } });
  } catch (err) {
    next(err);
  }
};

/** ---------------------------------------------------------------
 * GET /assignments – list teacher's assignments
 * Supports optional pagination (page, limit) – default 1/20.
 * --------------------------------------------------------------- */
export const listAssignments = async (req, res, next) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const [assignments, total] = await Promise.all([
      Assignment.find({ teacherId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Assignment.countDocuments({ teacherId: req.user._id })
    ]);
    res.json({ data: assignments, meta: { page, limit, total } });
  } catch (err) {
    next(err);
  }
};

/** ---------------------------------------------------------------
 * GET /assignments/:id/submissions – list all submissions for an assignment
 * --------------------------------------------------------------- */
export const getSubmissions = async (req, res, next) => {
  try {
    const assignment = await Assignment.findOne({ _id: req.params.id, teacherId: req.user._id })
      .select('submissions')
      .lean();
    if (!assignment) {
      return next(new AppError('NOT_FOUND', 'Assignment not found', 404));
    }
    res.json({ data: assignment.submissions || [] });
  } catch (err) {
    next(err);
  }
};

/** ---------------------------------------------------------------
 * PATCH /assignments/:id/submissions/:studentId – teacher reviews a submission
 * Body: { decision: 'Approved'|'Rejected', feedback? }
 * --------------------------------------------------------------- */
export const updateSubmission = async (req, res, next) => {
  try {
    const { decision, feedback } = req.body;
    if (!decision || !['Approved', 'Rejected'].includes(decision)) {
      return next(new AppError('VALIDATION', 'Invalid decision value', 400));
    }
    const assignment = await Assignment.findOne({ _id: req.params.id, teacherId: req.user._id });
    if (!assignment) {
      return next(new AppError('NOT_FOUND', 'Assignment not found', 404));
    }
    const submission = assignment.submissions.find(s => String(s.studentId) === req.params.studentId);
    if (!submission) {
      return next(new AppError('NOT_FOUND', 'Submission not found', 404));
    }
    // Prevent re‑review of already decided submission
    if (submission.status !== ASSIGNMENT_SUBMISSION_STATUS.SUBMITTED) {
      return next(new AppError('CONFLICT', 'Submission already reviewed', 409));
    }
    // Map decision string to constant values
    submission.status = decision === 'Approved' ? ASSIGNMENT_SUBMISSION_STATUS.APPROVED : ASSIGNMENT_SUBMISSION_STATUS.REJECTED;
    if (feedback) submission.feedback = feedback;
    submission.reviewedAt = new Date();
    await assignment.save();

    // Notify the student about the review result (best-effort; never fail the review).
    try {
      const reviewMessage = feedback
        ? `Your assignment "${assignment.title}" was ${decision}. Feedback: ${feedback}`
        : `Your assignment "${assignment.title}" was ${decision}`;
      await notificationService.createNotification({
        userId: req.params.studentId,
        title: 'Assignment review',
        message: reviewMessage,
        type: 'assignment',
        link: '/student/assignments'
      });
    } catch (notificationError) {
      console.error('[ASSIGNMENT NOTIFICATION ERROR]', notificationError);
    }

    res.json({ data: submission });
  } catch (err) {
    next(err);
  }
};

