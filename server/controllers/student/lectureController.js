// Student Lecture Controller (API_CONTRACT.md section 3, M4)
const { Batch, Recording } = require('../../models');
const AppError = require('../../utils/AppError');
const { isStudentLocked } = require('../../services/lockService');

// GET /api/student/lectures
async function listMyLectures(req, res) {
  const locked = await isStudentLocked(req.user._id);
  if (locked.isLocked) {
    throw new AppError('LOCKED', 'Fees are due; lectures are locked', 403, [
      { reason: locked.reason || 'FEE_OVERDUE' }
    ]);
  }

  const batches = await Batch.find({ students: req.user._id }).select('_id').lean();
  const batchIds = batches.map((batch) => batch._id);

  if (batchIds.length === 0) {
    return res.status(200).json({ data: [] });
  }

  const recordings = await Recording.find({
    batchId: { $in: batchIds },
    isVisible: true,
    status: 'ready'
  })
    .select('batchId title classDate durationMinutes fileSizeBytes')
    .sort({ classDate: -1 })
    .lean();

  const data = recordings.map((recording) => ({
    id: recording._id,
    batchId: recording.batchId,
    title: recording.title,
    classDate: recording.classDate,
    durationMinutes: recording.durationMinutes,
    fileSizeBytes: recording.fileSizeBytes
  }));

  res.status(200).json({ data });
}

module.exports = {
  listMyLectures
};