// Student Recording Controller (API_CONTRACT.md section 3, M4)
const Recording = require('../../models/Recording');
const Batch = require('../../models/Batch');
const AppError = require('../../utils/AppError');
const driveService = require('../../services/driveService');
const { isStudentLocked } = require('../../services/lockService');

function sameId(a, b) {
  return String(a) === String(b);
}

function parseRange(header) {
  if (!header) return null;

  const match = /^bytes=(\d+)-(\d*)$/.exec(String(header).trim());
  if (!match) {
    throw new AppError('VALIDATION', 'Invalid Range header', 416);
  }

  const start = Number(match[1]);
  const end = match[2] === '' ? null : Number(match[2]);

  if (end !== null && end < start) {
    throw new AppError('VALIDATION', 'Invalid Range header', 416);
  }

  return { start, end };
}

async function isStudentInRecordingBatch(student, batchId) {
  if (student.batchId && sameId(student.batchId, batchId)) {
    return true;
  }
  const membership = await Batch.exists({ _id: batchId, students: student._id });
  return Boolean(membership);
}

// GET /api/student/lectures/:id/stream
async function streamLecture(req, res, next) {
  const locked = await isStudentLocked(req.user._id);
  if (locked.isLocked) {
    throw new AppError('LOCKED', 'Fees are due; streaming is locked', 403, [
      { reason: locked.reason || 'FEE_OVERDUE' }
    ]);
  }

  const recording = await Recording.findOne({ _id: req.params.id, isVisible: true })
    .select('+driveFileId');

  if (!recording) {
    throw new AppError('NOT_FOUND', 'Lecture not found', 404);
  }

  const isMember = await isStudentInRecordingBatch(req.user, recording.batchId);
  if (!isMember) {
    throw new AppError('FORBIDDEN', 'This lecture does not belong to your batch', 403);
  }

  const range = parseRange(req.headers.range);
  const result = await driveService.streamRecording(recording.driveFileId, range);

  if (!result || !result.stream) {
    throw new AppError('INTERNAL', 'Unable to stream this lecture', 500);
  }

  const status = range ? 206 : 200;
  const start = Number.isInteger(result.start) ? result.start : 0;
  const total = Number.isInteger(result.total) ? result.total : null;
  const end = Number.isInteger(result.end) ? result.end : total !== null ? total - 1 : null;

  res.status(status);
  res.setHeader('Content-Type', result.contentType || 'video/mp4');
  res.setHeader('Accept-Ranges', 'bytes');

  if (total !== null && end !== null) {
    res.setHeader('Content-Length', end - start + 1);
    if (status === 206) {
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    }
  }

  result.stream.on('error', (err) => {
    if (!res.headersSent) {
      next(err);
    } else {
      res.destroy(err);
    }
  });

  result.stream.pipe(res);
}

module.exports = {
  streamLecture
};
