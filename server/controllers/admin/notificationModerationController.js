// Admin Notification Moderation Controller (N4-MOD1-S + N4-GRP1-S group by batchSendId)
const { Notification, User } = require('../../models');
const { getPagination, formatPaginatedResponse } = require('../../utils/pagination');
const AppError = require('../../utils/AppError');
const notificationService = require('../../services/notificationService');

// Group key: batchSendId for new sends, legacy fallback title|ISO-date
function sentGroupKeyStage() {
  return {
    $ifNull: [
      '$batchSendId',
      {
        $concat: [
          '$title',
          '|',
          { $dateToString: { format: '%Y-%m-%dT%H:%M:%S.%LZ', date: '$createdAt' } }
        ]
      }
    ]
  };
}

// GET /api/admin/notifications/sent – sent notifications log (one send = one item)
async function listSentNotifications(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const match = { sentBy: { $exists: true } };

  const [groups, countResult] = await Promise.all([
    Notification.aggregate([
      { $match: match },
      {
        $group: {
          _id: sentGroupKeyStage(),
          title: { $first: '$title' },
          targetLabel: { $first: '$targetLabel' },
          senderName: { $first: '$senderName' },
          senderRole: { $first: '$senderRole' },
          sentBy: { $first: '$sentBy' },
          isHidden: { $first: '$isHidden' },
          hiddenBy: { $first: '$hiddenBy' },
          createdAt: { $first: '$createdAt' },
          recipientCount: { $sum: 1 }
        }
      },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit }
    ]),
    Notification.aggregate([
      { $match: match },
      { $group: { _id: sentGroupKeyStage() } },
      { $count: 'total' }
    ])
  ]);

  const total = countResult[0] ? countResult[0].total : 0;

  const senderIds = Array.from(new Set(groups.map((g) => g.sentBy).filter(Boolean).map(String)));
  const hiddenByIds = Array.from(new Set(groups.map((g) => g.hiddenBy).filter(Boolean).map(String)));

  const [senders, hiddenUsers] = await Promise.all([
    senderIds.length > 0 ? User.find({ _id: { $in: senderIds } }).select('name role').lean() : [],
    hiddenByIds.length > 0 ? User.find({ _id: { $in: hiddenByIds } }).select('name').lean() : []
  ]);

  const senderMap = new Map(senders.map((sender) => [String(sender._id), sender]));
  const hiddenByMap = new Map(hiddenUsers.map((user) => [String(user._id), user]));

  const data = groups.map((group) => {
    const sender = group.sentBy ? senderMap.get(String(group.sentBy)) : null;
    const hiddenBy = group.hiddenBy ? hiddenByMap.get(String(group.hiddenBy)) : null;

    return {
      id: String(group._id),
      title: group.title,
      targetLabel: group.targetLabel || null,
      senderName: (sender && sender.name) || group.senderName || null,
      senderRole: (sender && sender.role) || group.senderRole || null,
      isHidden: group.isHidden,
      hiddenBy: (hiddenBy && hiddenBy.name) || null,
      createdAt: group.createdAt,
      recipientCount: group.recipientCount
    };
  });

  res.status(200).json(formatPaginatedResponse(data, total, page, limit));
}

// PATCH /api/admin/notifications/:id/hide – whole send group
async function hideNotification(req, res) {
  const filter = await notificationService.resolveNotificationGroupFilter(req.params.id);

  const result = await Notification.updateMany(filter, {
    isHidden: true,
    hiddenBy: req.user._id,
    hiddenAt: new Date()
  });

  if (!result.matchedCount) {
    throw new AppError('NOT_FOUND', 'Notification not found', 404);
  }

  res.status(200).json({
    data: { id: req.params.id, isHidden: true }
  });
}

// PATCH /api/admin/notifications/:id/unhide – whole send group
async function unhideNotification(req, res) {
  const filter = await notificationService.resolveNotificationGroupFilter(req.params.id);

  const result = await Notification.updateMany(filter, {
    isHidden: false,
    hiddenBy: null,
    hiddenAt: null
  });

  if (!result.matchedCount) {
    throw new AppError('NOT_FOUND', 'Notification not found', 404);
  }

  res.status(200).json({
    data: { id: req.params.id, isHidden: false }
  });
}

// DELETE /api/admin/notifications/:id – whole send group
async function deleteNotification(req, res) {
  const filter = await notificationService.resolveNotificationGroupFilter(req.params.id);

  const result = await Notification.deleteMany(filter);

  if (!result.deletedCount) {
    throw new AppError('NOT_FOUND', 'Notification not found', 404);
  }

  res.status(200).json({
    data: { id: req.params.id }
  });
}

module.exports = {
  listSentNotifications,
  hideNotification,
  unhideNotification,
  deleteNotification
};
