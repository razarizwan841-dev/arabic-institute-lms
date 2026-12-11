// Student Assignment Controller (API_CONTRACT.md section 3, M4)
const Assignment = require('../../models/Assignment');
const Batch = require('../../models/Batch');
const AppError = require('../../utils/AppError');
const r2Service = require('../../services/r2Service');
const { detectFileType } = require('../../utils/fileCheck');
const {
  ASSIGNMENT_TARGET_TYPES,
  ASSIGNMENT_SUBMISSION_STATUS
} = require('../../config/constants');

const LIST_STATUSES = new Set(['all', 'pending', 'submitted', 'approved', 'rejected']);

function sameId(a, b) {
  return String(a) === String(b);
}

async function getStudentBatchIds(student) {
  const batches = await Batch.find({ students: student._id }).select('_id').lean();
  const ids = batches.map((batch) => batch._id);

  if (student.batchId && !ids.some((id) => sameId(id, student.batchId))) {
    ids.push(student.batchId);
  }

  return ids;
}

async function getTargetFilter(student) {
  const batchIds = await getStudentBatchIds(student);
  return {
    $or: [
      { targetType: ASSIGNMENT_TARGET_TYPES.STUDENT, targetId: student._id },
      { targetType: ASSIGNMENT_TARGET_TYPES.BATCH, targetId: { $in: batchIds } }
    ]
  };
}

function ownSubmission(assignment, studentId) {
  return (assignment.submissions || []).find((submission) =>
    sameId(submission.studentId, studentId)
  ) || null;
}

function toStudentAssignment(assignment, studentId) {
  const submission = ownSubmission(assignment, studentId);

  return {
    id: assignment._id,
    title: assignment.title,
    details: assignment.details,
    targetType: assignment.targetType,
    targetId: assignment.targetId,
    dueDate: assignment.dueDate,
    createdAt: assignment.createdAt,
    submission: submission
      ? {
          text: submission.text,
          fileKey: submission.fileKey,
          submittedAt: submission.submittedAt,
          status: submission.status,
          feedback: submission.feedback,
          reviewedAt: submission.reviewedAt
        }
      : null
  };
}

// GET /api/student/assignments?status=
async function listAssignments(req, res) {
  const status = String(req.query.status || 'all').toLowerCase();
  if (!LIST_STATUSES.has(status)) {
    throw new AppError('VALIDATION', 'Invalid assignment status', 400, [
      { field: 'status', message: 'Must be all, pending, submitted, approved or rejected' }
    ]);
  }

  const filter = await getTargetFilter(req.user);
  const assignments = await Assignment.find(filter).sort({ dueDate: 1, createdAt: -1 }).lean();

  let data = assignments.map((assignment) => toStudentAssignment(assignment, req.user._id));

  if (status !== 'all') {
    data = data.filter((assignment) => {
      if (status === 'pending') return !assignment.submission;
      return assignment.submission && assignment.submission.status === status;
    });
  }

  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  res.status(200).json({
    data: data.slice(skip, skip + limit),
    meta: { page, limit, total: data.length }
  });
}

// POST /api/student/assignments/:id/submit
async function submitAssignment(req, res) {
  const filter = await getTargetFilter(req.user);
  const assignment = await Assignment.findOne({
    _id: req.params.id,
    $and: [filter]
  });

  if (!assignment) {
    throw new AppError('NOT_FOUND', 'Assignment not found', 404);
  }

  const existing = ownSubmission(assignment, req.user._id);
  if (existing && existing.status === ASSIGNMENT_SUBMISSION_STATUS.APPROVED) {
    throw new AppError('CONFLICT', 'Approved submission cannot be updated', 409);
  }

  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text && !req.file) {
    throw new AppError('VALIDATION', 'Submit text or a file', 400, [
      { field: 'text', message: 'Text or file is required' }
    ]);
  }

  let fileKey = existing ? existing.fileKey : undefined;
  if (req.file) {
    const fileType = detectFileType(req.file.buffer);
    const ext = fileType ? fileType.ext : 'bin';
    const key = r2Service.generateRandomKey('assignments', ext);
    fileKey = await r2Service.uploadPrivateFile(
      req.file.buffer,
      key,
      fileType ? fileType.mime : req.file.mimetype
    );
  }

  if (existing) {
    existing.text = text || existing.text;
    existing.fileKey = fileKey;
    existing.submittedAt = new Date();
    existing.status = ASSIGNMENT_SUBMISSION_STATUS.SUBMITTED;
    existing.feedback = undefined;
    existing.reviewedAt = undefined;
  } else {
    assignment.submissions.push({
      studentId: req.user._id,
      text: text || undefined,
      fileKey,
      submittedAt: new Date(),
      status: ASSIGNMENT_SUBMISSION_STATUS.SUBMITTED
    });
  }

  await assignment.save();

  const saved = ownSubmission(assignment, req.user._id);
  res.status(existing ? 200 : 201).json({
    data: {
      text: saved.text,
      fileKey: saved.fileKey,
      submittedAt: saved.submittedAt,
      status: saved.status
    }
  });
}

module.exports = {
  listAssignments,
  submitAssignment
};
