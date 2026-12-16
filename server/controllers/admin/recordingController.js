// Admin Recording Controller (API_CONTRACT.md section 6, M4)
import { Recording } from '../../models/index.js';
import AppError from '../../utils/AppError.js';

// GET /api/admin/recordings?batchId=
async function listRecordings(req, res) {
  const filter = {};
  if (req.query.batchId) {
    filter.batchId = req.query.batchId;
  }

  const recordings = await Recording.find(filter)
    .select('batchId title classDate status isVisible fileSizeBytes')
    .sort({ classDate: -1 })
    .lean();

  const data = recordings.map((recording) => ({
    id: recording._id,
    batchId: recording.batchId,
    title: recording.title,
    classDate: recording.classDate,
    status: recording.status,
    isVisible: recording.isVisible,
    fileSizeBytes: recording.fileSizeBytes
  }));

  res.status(200).json({ data });
}

export {
  listRecordings
};