// Teacher Recording Controller (API_CONTRACT.md section 4, M4)
const { Batch, Recording } = require('../../models');
const AppError = require('../../utils/AppError');

function sameId(a, b) {
  return String(a) === String(b);
}

// GET /api/teacher/recordings?batchId=
async function listRecordings(req, res) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  const permanent = await Batch.find({ teacherId: req.user._id })
    .select('_id')
    .lean();

  const substitute = await Batch.find({
    substitutions: {
      $elemMatch: {
        substituteTeacherId: req.user._id,
        date: { $gte: today, $lt: tomorrow }
      }
    }
  })
    .select('_id')
    .lean();

  const allowedIds = Array.from(
    new Set([...permanent, ...substitute].map((batch) => String(batch._id)))
  );

  let batchIds = allowedIds;
  if (req.query.batchId) {
    if (!allowedIds.includes(String(req.query.batchId))) {
      throw new AppError('FORBIDDEN', 'You do not have access to this batch', 403);
    }
    batchIds = [String(req.query.batchId)];
  }

  if (batchIds.length === 0) {
    return res.status(200).json({ data: [] });
  }

  const recordings = await Recording.find({
    batchId: { $in: batchIds },
    isVisible: true
  })
    .select('batchId title classDate status isVisible fileSizeBytes durationMinutes')
    .sort({ classDate: -1 })
    .lean();

  const data = recordings.map((recording) => ({
    id: recording._id,
    batchId: recording.batchId,
    title: recording.title,
    classDate: recording.classDate,
    status: recording.status,
    isVisible: recording.isVisible,
    fileSizeBytes: recording.fileSizeBytes,
    durationMinutes: recording.durationMinutes
  }));

  res.status(200).json({ data });
}

module.exports = {
  listRecordings
};