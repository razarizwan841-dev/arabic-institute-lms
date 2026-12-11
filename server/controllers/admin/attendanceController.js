// Admin Attendance Controller (API_CONTRACT.md section 6, M3)
const { Batch, Attendance } = require('../../models');
const AppError = require('../../utils/AppError');

function normalizeDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    throw new AppError('VALIDATION', 'Invalid date', 400, [
      { field: 'date', message: 'Must be a valid date' }
    ]);
  }
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

// GET /api/admin/batches/:id/attendance?date=YYYY-MM-DD
async function getBatchAttendance(req, res) {
  const batch = await Batch.findById(req.params.id);
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Batch not found', 404);
  }

  const date = normalizeDate(req.query.date);
  const populated = await Batch.findById(batch._id).populate('students', 'name');
  const records = await Attendance.find({ batchId: batch._id, date }).lean();
  const byStudent = new Map(records.map((record) => [String(record.userId), record]));

  const data = (populated.students || []).map((student) => ({
    studentId: student._id,
    name: student.name,
    status: byStudent.get(String(student._id))?.status || 'absent'
  }));

  res.status(200).json({ data });
}

module.exports = {
  getBatchAttendance
};
