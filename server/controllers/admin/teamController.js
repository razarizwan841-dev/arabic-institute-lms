// Admin TeamMember Controller (M5b Public-site backend – Admin CRUD)
const TeamMember = require('../../models/TeamMember');
const AppError = require('../../utils/AppError');

async function listTeamMembers(req, res) {
  const members = await TeamMember.find().sort({ order: 1, createdAt: 1 });
  res.status(200).json({ data: members });
}

async function getTeamMember(req, res) {
  const member = await TeamMember.findById(req.params.id);
  if (!member) {
    throw new AppError('NOT_FOUND', 'Team member not found', 404);
  }
  res.status(200).json({ data: member });
}

async function createTeamMember(req, res) {
  const { name, roleTitle, bio, photoUrl, isFounder, isVisible, order } = req.body;
  const member = await TeamMember.create({ name, roleTitle, bio, photoUrl, isFounder, isVisible, order });
  res.status(201).json({ data: member });
}

async function updateTeamMember(req, res) {
  const existing = await TeamMember.findById(req.params.id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Team member not found', 404);
  }
  const { name, roleTitle, bio, photoUrl, isFounder, isVisible, order } = req.body;
  const update = {};
  if (name !== undefined) update.name = name;
  if (roleTitle !== undefined) update.roleTitle = roleTitle;
  if (bio !== undefined) update.bio = bio;
  if (photoUrl !== undefined) update.photoUrl = photoUrl;
  if (isFounder !== undefined) update.isFounder = isFounder;
  if (isVisible !== undefined) update.isVisible = isVisible;
  if (order !== undefined) update.order = order;

  const member = await TeamMember.findByIdAndUpdate(req.params.id, update, { new: true });
  res.status(200).json({ data: member });
}

async function deleteTeamMember(req, res) {
  const member = await TeamMember.findById(req.params.id);
  if (!member) {
    throw new AppError('NOT_FOUND', 'Team member not found', 404);
  }
  await TeamMember.findByIdAndDelete(req.params.id);
  res.status(200).json({ data: { id: member._id } });
}

module.exports = {
  listTeamMembers,
  getTeamMember,
  createTeamMember,
  updateTeamMember,
  deleteTeamMember
};
