// Admin UpcomingBatch Controller (M5b Public-site backend – Admin CRUD)
const UpcomingBatch = require('../../models/UpcomingBatch');
const Level = require('../../models/Level');
const AppError = require('../../utils/AppError');
const { getPagination, formatPaginatedResponse } = require('../../utils/pagination');

async function listUpcomingBatches(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const batches = await UpcomingBatch.find()
    .populate('levelId', 'number title')
    .sort({ startDate: 1 })
    .skip(skip)
    .limit(limit);
  const total = await UpcomingBatch.countDocuments();
  res.status(200).json(formatPaginatedResponse(batches, total, page, limit));
}

async function getUpcomingBatch(req, res) {
  const batch = await UpcomingBatch.findById(req.params.id).populate('levelId', 'number title');
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Upcoming batch not found', 404);
  }
  res.status(200).json({ data: batch });
}

async function createUpcomingBatch(req, res) {
  const { title, levelId, startDate, isActive } = req.body;
  if (!title || !levelId || !startDate) {
    throw new AppError('VALIDATION', 'Title, levelId and startDate are required', 400, [
      { field: 'title', message: 'Required' },
      { field: 'levelId', message: 'Required' },
      { field: 'startDate', message: 'Required' }
    ]);
  }

  const level = await Level.findById(levelId);
  if (!level) {
    throw new AppError('NOT_FOUND', 'Level not found', 404);
  }

  const batch = await UpcomingBatch.create({
    title,
    levelId,
    startDate: new Date(startDate),
    isActive
  });

  res.status(201).json({ data: batch });
}

async function updateUpcomingBatch(req, res) {
  const existing = await UpcomingBatch.findById(req.params.id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Upcoming batch not found', 404);
  }

  const { title, levelId, startDate, isActive } = req.body;
  const update = {};
  if (title !== undefined) update.title = title;
  if (levelId !== undefined) {
    const level = await Level.findById(levelId);
    if (!level) {
      throw new AppError('NOT_FOUND', 'Level not found', 404);
    }
    update.levelId = levelId;
  }
  if (startDate !== undefined) update.startDate = new Date(startDate);
  if (isActive !== undefined) update.isActive = isActive;

  const batch = await UpcomingBatch.findByIdAndUpdate(req.params.id, update, { new: true });
  res.status(200).json({ data: batch });
}

async function deleteUpcomingBatch(req, res) {
  const batch = await UpcomingBatch.findById(req.params.id);
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Upcoming batch not found', 404);
  }
  await UpcomingBatch.findByIdAndDelete(req.params.id);
  res.status(200).json({ data: { id: batch._id } });
}

module.exports = {
  listUpcomingBatches,
  getUpcomingBatch,
  createUpcomingBatch,
  updateUpcomingBatch,
  deleteUpcomingBatch
};
