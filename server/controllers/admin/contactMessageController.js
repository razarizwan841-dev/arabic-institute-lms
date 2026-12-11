// Admin ContactMessage Controller (M5b Public-site backend – Read/Unread inbox)
const ContactMessage = require('../../models/ContactMessage');
const { getPagination, formatPaginatedResponse } = require('../../utils/pagination');
const AppError = require('../../utils/AppError');

async function listContactMessages(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = req.query.isRead === undefined ? {} : { isRead: req.query.isRead === 'true' };
  const messages = await ContactMessage.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
  const total = await ContactMessage.countDocuments(filter);
  res.status(200).json(formatPaginatedResponse(messages, total, page, limit));
}

async function setContactMessageRead(req, res) {
  const isRead = req.body && req.body.isRead;
  if (typeof isRead !== 'boolean') {
    throw new AppError('VALIDATION', 'isRead must be boolean', 400, [
      { field: 'isRead', message: 'Must be true or false' }
    ]);
  }

  const message = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    { isRead },
    { new: true }
  );
  if (!message) {
    throw new AppError('NOT_FOUND', 'Contact message not found', 404);
  }
  res.status(200).json({ data: message });
}

module.exports = {
  listContactMessages,
  setContactMessageRead
};
