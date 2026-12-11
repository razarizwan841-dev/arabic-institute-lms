// Teacher Notification Sent Controller (N4-RECALL1-S + N4-GRP1-S group by batchSendId)
const { Notification } = require('../../models');
const { getPagination, formatPaginatedResponse } = require('../../utils/pagination');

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

// GET /api/teacher/notifications/sent – teacher's own sent notifications (one send = one item)
async function listMySentNotifications(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const match = { sentBy: req.user._id };

  const [groups, countResult] = await Promise.all([
    Notification.aggregate([
      { $match: match },
      {
        $group: {
          _id: sentGroupKeyStage(),
          title: { $first: '$title' },
          targetLabel: { $first: '$targetLabel' },
          createdAt: { $first: '$createdAt' },
          isHidden: { $first: '$isHidden' },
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

  const data = groups.map((group) => ({
    id: String(group._id),
    title: group.title,
    targetLabel: group.targetLabel || null,
    createdAt: group.createdAt,
    isHidden: group.isHidden,
    recipientCount: group.recipientCount
  }));

  res.status(200).json(formatPaginatedResponse(data, total, page, limit));
}

module.exports = { listMySentNotifications };
