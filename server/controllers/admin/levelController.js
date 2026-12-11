// Admin Level Controller
const { Level } = require('../../models');

// GET /api/admin/levels
async function listLevels(req, res) {
  const levels = await Level.find({}).select('number title').sort({ number: 1 }).lean();
  const data = levels.map((level) => ({
    id: String(level._id),
    number: level.number,
    name: level.title ? level.title.en : undefined
  }));
  res.status(200).json({ data });
}

module.exports = {
  listLevels
};