// Notification Controller (API_CONTRACT.md section 5)
const crypto = require('crypto');
const notificationService = require('../services/notificationService');
const { User, Batch, Notification } = require('../models');
const { ROLES, ACCOUNT_STATUS } = require('../config/constants');
const AppError = require('../utils/AppError');

async function sendNotification(req, res) {
  const { target, title, message } = req.body;
  const senderId = req.user._id;
  const batchSendId = crypto.randomUUID(); // N4-GRP1-S one send -> one group id

  if (req.user.role === ROLES.TEACHER) {
    if (target.type === 'teacher') {
      throw new AppError('FORBIDDEN', 'Teachers cannot send notifications to teachers', 403);
    }
    if (target.type === 'all') {
      throw new AppError('FORBIDDEN', 'Teachers cannot send notifications to all students', 403);
    }
  }

  let studentIds = [];
  let targetLabel = null;

  if (target.type === 'student') {
    const student = await User.findById(target.studentId).select('_id name').lean();
    if (!student) {
      throw new AppError('NOT_FOUND', 'Student not found', 404);
    }

    if (req.user.role === ROLES.TEACHER) {
      const ownedBatch = await Batch.findOne({
        teacherId: req.user._id,
        students: target.studentId,
        status: 'active',
      }).lean();

      if (!ownedBatch) {
        throw new AppError('FORBIDDEN', 'Teacher can only notify students from their own batch', 403);
      }
    }

    targetLabel = `Student: ${student.name}`;
    studentIds = [target.studentId];
  } else if (target.type === 'batch') {
    const batch = await Batch.findById(target.batchId).select('_id name students teacherId').lean();
    if (!batch) {
      throw new AppError('NOT_FOUND', 'Batch not found', 404);
    }

    if (req.user.role === ROLES.TEACHER && String(batch.teacherId) !== String(req.user._id)) {
      throw new AppError('FORBIDDEN', 'Teacher can only notify students from their own batch', 403);
    }

    targetLabel = `Batch: ${batch.name}`;
    studentIds = (batch.students || []).map((id) => id.toString());
  } else if (target.type === 'teacher') {
    const teacher = await User.findOne({
      _id: target.teacherId,
      role: ROLES.TEACHER,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
    })
      .select('_id name')
      .lean();

    if (!teacher) {
      throw new AppError('NOT_FOUND', 'Teacher not found', 404);
    }

    targetLabel = `Teacher: ${teacher.name}`;
    studentIds = [teacher._id.toString()];
  } else if (target.type === 'all') {
    const users = await User.find({
      role: { $in: [ROLES.STUDENT, ROLES.TEACHER] },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
    })
      .select('_id')
      .lean();

    targetLabel = 'All students and teachers';
    studentIds = users.map((user) => user._id.toString());
  }

  const notifications = await notificationService.notifyStudents({
    userIds: studentIds,
    title,
    message,
    type: 'custom',
    sentBy: senderId,
    senderName: req.user.name,
    senderRole: req.user.role,
    batchSendId,
    targetLabel,
  });

  const sentCount = Array.isArray(notifications) ? notifications.length : 0;

  return res.status(201).json({
    data: { sentCount },
  });
}

async function recallNotification(req, res) {
  const filter = await notificationService.resolveNotificationGroupFilter(req.params.id);

  const notification = await Notification.findOne(filter).lean();
  if (!notification) {
    throw new AppError('NOT_FOUND', 'Notification not found', 404);
  }

  if (String(notification.sentBy) !== String(req.user._id)) {
    throw new AppError('FORBIDDEN', 'You can only recall your own sent notifications', 403);
  }

  await Notification.updateMany(filter, {
    isHidden: true,
    hiddenBy: req.user._id,
    hiddenAt: new Date()
  });

  res.status(200).json({
    data: { id: req.params.id, isHidden: true }
  });
}

async function getNotifications(req, res) {
  const result = await notificationService.getUserNotifications(req.user._id, req.query);
  res.status(200).json(result);
}

async function markAsRead(req, res) {
  const notification = await notificationService.markNotificationAsRead(req.params.id, req.user._id);
  res.status(200).json({
    data: notification,
  });
}

async function markAllAsRead(req, res) {
  await notificationService.markAllNotificationsAsRead(req.user._id);
  res.status(200).json({
    data: { message: 'All notifications marked as read' },
  });
}

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  sendNotification,
  recallNotification,
};
