// Notification Service (API_CONTRACT.md section 5 & TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');
const { Notification, User } = require('../models');
const { ROLES, ACCOUNT_STATUS } = require('../config/constants');
const { getPagination, formatPaginatedResponse } = require('../utils/pagination');
const AppError = require('../utils/AppError');

async function createNotification({ userId, title, message, type = 'account', link, sentBy, senderName, senderRole }) {
  return Notification.create({
    userId,
    title,
    message,
    type,
    link,
    isRead: false,
    sentBy,
    senderName,
    senderRole
  });
}

async function notifyStudents({ userIds, title, message, type, link, sentBy, senderName, senderRole, batchSendId, targetLabel }) {
  const notifications = userIds.map((userId) => ({
    userId,
    title,
    message,
    type: type || 'custom',
    link,
    isRead: false,
    sentBy,
    senderName,
    senderRole,
    batchSendId,
    targetLabel
  }));

  if (notifications.length === 0) {
    return [];
  }

  return Notification.insertMany(notifications);
}

async function notifyAdmins({ title, message, type = 'account', link }) {
  const admins = await User.find({
    role: { $in: [ROLES.ADMIN, ROLES.FOUNDER] },
    accountStatus: ACCOUNT_STATUS.ACTIVE
  })
    .select('_id')
    .lean();

  if (admins.length === 0) return [];

  const notifications = admins.map((admin) => ({
    userId: admin._id,
    title,
    message,
    type,
    link,
    isRead: false
  }));

  return Notification.insertMany(notifications);
}

async function getUserNotifications(userId, query = {}) {
  const { page, limit, skip } = getPagination(query);
  const filter = { userId, isHidden: { $ne: true } };

  if (query.unread === 'true' || query.unread === true) {
    filter.isRead = false;
  }

  const [items, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter)
  ]);

  return formatPaginatedResponse(items, total, page, limit);
}

async function markNotificationAsRead(notificationId, userId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { isRead: true } },
    { new: true }
  );

  if (!notification) {
    throw new AppError('NOT_FOUND', 'Notification not found', 404);
  }

  return notification;
}

async function markAllNotificationsAsRead(userId) {
  await Notification.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true } }
  );
  return { success: true };
}

// Resolve a route param (batchSendId, legacy notification id, or legacy group key)
// into a filter that matches the whole send group (N4-GRP1-S)
async function resolveNotificationGroupFilter(param) {
  if (mongoose.Types.ObjectId.isValid(param)) {
    const notification = await Notification.findById(param).lean();
    if (notification) {
      return notification.batchSendId
        ? { batchSendId: notification.batchSendId }
        : { title: notification.title, createdAt: notification.createdAt };
    }
  }

  const byBatchSendId = await Notification.findOne({ batchSendId: param }).lean();
  if (byBatchSendId) {
    return { batchSendId: param };
  }

  // Legacy group key: title|ISO-date
  const separatorIndex = String(param).lastIndexOf('|');
  if (separatorIndex > 0) {
    const title = String(param).slice(0, separatorIndex);
    const createdAt = new Date(String(param).slice(separatorIndex + 1));
    if (!Number.isNaN(createdAt.getTime())) {
      return { title, createdAt };
    }
  }

  return { batchSendId: param };
}

module.exports = {
  createNotification,
  notifyStudents,
  resolveNotificationGroupFilter,
  notifyAdmins,
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead
};
