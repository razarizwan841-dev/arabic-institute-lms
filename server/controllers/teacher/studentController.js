// Teacher Student Controller — C4
// GET /api/teacher/students: students of the teacher's own batches only.
// Privacy: email/phone are never selected or returned.
const { User, Batch } = require('../../models');
const { ROLES } = require('../../config/constants');
const { getPagination, formatPaginatedResponse } = require('../../utils/pagination');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listStudents(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const batches = await Batch.find({ teacherId: req.user._id })
    .select('_id name students')
    .lean();

  // studentId -> first batch of this teacher that contains the student
  const batchByStudent = new Map();
  for (const batch of batches) {
    for (const studentId of batch.students || []) {
      const key = String(studentId);
      if (!batchByStudent.has(key)) {
        batchByStudent.set(key, { batchId: batch._id, batchName: batch.name });
      }
    }
  }

  const studentIds = Array.from(batchByStudent.keys());
  if (studentIds.length === 0) {
    return res.status(200).json(formatPaginatedResponse([], 0, page, limit));
  }

  const filter = { _id: { $in: studentIds }, role: ROLES.STUDENT };
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    // Email matching stays scoped to this teacher's students via _id $in.
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const [students, total] = await Promise.all([
    User.find(filter)
      .select('_id name')
      .sort({ name: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter)
  ]);

  const data = students.map((student) => {
    const batch = batchByStudent.get(String(student._id)) || {};
    return {
      id: student._id,
      name: student.name,
      batchId: batch.batchId || null,
      batchName: batch.batchName || null
    };
  });

  res.status(200).json(formatPaginatedResponse(data, total, page, limit));
}

module.exports = { listStudents };
