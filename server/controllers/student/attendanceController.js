// Student Attendance Controller (API_CONTRACT.md section 3, M3/M4)
const { Attendance, Batch } = require('../../models');

// GET /api/student/attendance
async function getMyAttendance(req, res) {
  const records = await Attendance.find({ userId: req.user._id })
    .sort({ date: -1 })
    .lean();

  const batchIds = Array.from(new Set(records.map((record) => String(record.batchId))));
  const batches = batchIds.length
    ? await Batch.find({ _id: { $in: batchIds } }).select('name').lean()
    : [];
  const batchNameById = new Map(batches.map((batch) => [String(batch._id), batch.name]));

  const totals = { present: 0, absent: 0, leave: 0 };
  const history = records.map((record) => {
    if (totals[record.status] !== undefined) {
      totals[record.status] += 1;
    }
    return {
      date: record.date,
      status: record.status,
      batchId: record.batchId,
      batchName: batchNameById.get(String(record.batchId)) || null
    };
  });

  res.status(200).json({
    data: {
      totals,
      history
    }
  });
}

module.exports = {
  getMyAttendance
};
