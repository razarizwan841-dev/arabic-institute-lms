// Public Controller (API_CONTRACT.md section 2, M5b Public-site backend)
// Public content only: no auth, no internal ids, no staff phone numbers.

import Level from '../models/Level.js';
import SampleLecture from '../models/SampleLecture.js';
import TeamMember from '../models/TeamMember.js';
import Review from '../models/Review.js';
import UpcomingBatch from '../models/UpcomingBatch.js';
import Batch from '../models/Batch.js';
import AdmissionInquiry from '../models/AdmissionInquiry.js';
import ContactMessage from '../models/ContactMessage.js';
import { ADMISSION_INQUIRY_STATUS } from '../config/constants.js';
import { verifyTurnstileToken } from '../services/turnstileService.js';
import AppError from '../utils/AppError.js';
import * as notificationService from '../services/notificationService.js';
import r2Service from '../services/r2Service.js';
import * as usageService from '../services/usageService.js';

function toPublicLevel(level) {
  const data = level.toObject ? level.toObject() : { ...level };
  return {
    _id: data._id,
    course: data.course,
    number: data.number,
    category: data.category,
    fee: data.fee,
    title: {
      en: data.title ? data.title.en : undefined,
      ur: data.title ? data.title.ur : undefined,
      ar: data.title ? data.title.ar : undefined
    },
    description: data.description,
    syllabus: data.syllabus || []
  };
}

async function getCourses(req, res) {
  const levels = await Level.find({ isPublished: true }).sort({ number: 1 });
  res.status(200).json({ data: levels.map(toPublicLevel) });
}

async function getSampleLectures(req, res) {
  const lectures = await SampleLecture.find({ isPublic: true }).sort({ order: 1 });
  res.status(200).json({
    data: lectures.map((lecture) => ({
      _id: lecture._id,
      title: {
        en: lecture.title ? lecture.title.en : undefined,
        ur: lecture.title ? lecture.title.ur : undefined,
        ar: lecture.title ? lecture.title.ar : undefined
      },
      description: lecture.description,
      videoUrl: lecture.videoUrl,
      order: lecture.order
    }))
  });
}

async function getTeam(req, res) {
  const members = await TeamMember.find({ isVisible: true }).sort({ isFounder: -1, order: 1, createdAt: 1 });
  res.status(200).json({
    data: members.map((member) => ({
      _id: member._id,
      name: {
        en: member.name ? member.name.en : undefined,
        ur: member.name ? member.name.ur : undefined,
        ar: member.name ? member.name.ar : undefined
      },
      roleTitle: {
        en: member.roleTitle ? member.roleTitle.en : undefined,
        ur: member.roleTitle ? member.roleTitle.ur : undefined,
        ar: member.roleTitle ? member.roleTitle.ar : undefined
      },
      bio: member.bio,
      photoUrl: member.photoUrl,
      isFounder: member.isFounder,
      order: member.order
    }))
  });
}

async function getReviews(req, res) {
  const reviews = await Review.find({ isApprovedForSite: true }).sort({ createdAt: -1 });

  const videoReviews = reviews.filter((r) => r.type === 'video' && r.videoProvider === 'r2' && r.videoKey);
  if (videoReviews.length > 0) {
    await usageService.assertSignedUrlAllowed();
  }

  const data = await Promise.all(reviews.map(async (review) => {
    const base = {
      _id: review._id,
      type: review.type || 'text',
      studentName: review.studentName,
      rating: review.rating,
      comment: review.comment || '',
      caption: review.caption || review.comment || '',
      levelLabel: review.levelLabel || '',
      isApprovedForSite: review.isApprovedForSite,
      videoProvider: review.videoProvider || '',
    };

    if (review.type === 'video') {
      if (review.videoProvider === 'r2' && review.videoKey) {
        await usageService.incrementClassB();
        const url = await r2Service.getPresignedGetUrl(review.videoKey, 300);
        base.playbackUrl = url;
      } else if (review.videoProvider === 'youtube' || review.videoProvider === 'drive') {
        base.playbackUrl = review.videoUrl || '';
      } else {
        base.playbackUrl = review.videoUrl || '';
      }
    }

    return base;
  }));

  res.set('Cache-Control', 'private, no-store');
  res.status(200).json({ data });
}

function toPublicUpcomingBatch(batch) {
  return {
    _id: batch._id,
    title: {
      en: batch.title ? batch.title.en : undefined,
      ur: batch.title ? batch.title.ur : undefined,
      ar: batch.title ? batch.title.ar : undefined
    },
    levelId: batch.levelId,
    startDate: batch.startDate,
    isActive: batch.isActive,
    isHidden: batch.isHidden === true
  };
}

async function getUpcomingBatch(req, res) {
  // Compat (singular): return the next visible upcoming batch.
  // $ne: true treats legacy docs (missing isHidden) as visible.
  const batch = await UpcomingBatch.findOne({ isActive: true, isHidden: { $ne: true } }).sort({ startDate: 1 });
  res.status(200).json({ data: batch ? toPublicUpcomingBatch(batch) : null });
}

async function getUpcomingBatches(req, res) {
  const batches = await UpcomingBatch.find({ isActive: true, isHidden: { $ne: true } })
    .sort({ startDate: 1 })
    .limit(10);
  res.status(200).json({ data: batches.map(toPublicUpcomingBatch) });
}

// GET /api/public/batches?levelId=1..8
async function getBatchesByLevel(req, res) {
  const levelNumber = Number(req.query.levelId);
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > 8) {
    throw new AppError('VALIDATION', 'levelId must be between 1 and 8', 400, [
      { field: 'levelId', message: 'Must be an integer between 1 and 8' }
    ]);
  }

  const level = await Level.findOne({ number: levelNumber }).select('_id').lean();
  if (!level) {
    return res.status(200).json({ data: [] });
  }

  const batches = await Batch.find({ levelId: level._id, status: 'active' })
    .select('name nameIsAuto levelId schedule classMode')
    .sort({ name: 1 })
    .lean();

  const data = batches.map((batch) => ({
    id: batch._id,
    // O2O-1: never expose a student's name on the unauthenticated public endpoint
    name: batch.nameIsAuto ? '1-to-1' : batch.name,
    levelId: batch.levelId,
    classMode: batch.classMode,
    schedule: batch.schedule
  }));

  res.status(200).json({ data });
}

async function verifyPublicTurnstile(req) {
  const token = req.body ? req.body.turnstileToken : undefined;
  if (!token) {
    throw new AppError('VALIDATION', 'Captcha verification is required', 400, [
      { field: 'turnstileToken', message: 'Turnstile token is required' }
    ]);
  }
  const ok = await verifyTurnstileToken(token, req.ip);
  if (!ok) {
    throw new AppError('VALIDATION', 'Captcha verification failed, please try again', 400, [
      { field: 'turnstileToken', message: 'Invalid captcha challenge' }
    ]);
  }
}

async function createPreRegister(req, res) {
  await verifyPublicTurnstile(req);

  const { name, phone, email, selectedLevel, batchId } = req.body || {};

  let inquiryBatchId = null;
  if (batchId) {
    const batchIdString = String(batchId);
    if (!/^[0-9a-fA-F]{24}$/.test(batchIdString)) {
      throw new AppError('VALIDATION', 'batchId must be a valid id', 400, [
        { field: 'batchId', message: 'Must be a valid id' }
      ]);
    }
    const batch = await Batch.findById(batchIdString).select('levelId');
    if (!batch) {
      throw new AppError('VALIDATION', 'Batch not found', 400, [
        { field: 'batchId', message: 'Must be a valid batch' }
      ]);
    }
    const level = await Level.findOne({ number: Number(selectedLevel) }).select('_id').lean();
    if (!level || String(batch.levelId) !== String(level._id)) {
      throw new AppError('VALIDATION', 'batchId does not match selectedLevel', 400, [
        { field: 'batchId', message: 'Must match selected level' }
      ]);
    }
    inquiryBatchId = batch._id;
  }

  const inquiry = await AdmissionInquiry.create({
    name,
    phone,
    email,
    selectedLevel,
    batchId: inquiryBatchId,
    status: ADMISSION_INQUIRY_STATUS.NEW
  });

  try {
    await notificationService.notifyAdmins({
      title: 'New admission inquiry',
      message: `${name || 'A visitor'} submitted an admission inquiry (Level ${selectedLevel}).`,
      type: 'account',
      link: '/admin/admission-inquiries'
    });
  } catch (err) {
    console.error('[ADMISSION INQUIRY NOTIFY ERROR]', err);
  }

  const data = inquiry.toObject ? inquiry.toObject() : { ...inquiry };
  delete data.phone;
  res.status(201).json({ data });
}

async function createContact(req, res) {
  await verifyPublicTurnstile(req);

  const { name, email, phone, subject, message } = req.body || {};

  const contact = await ContactMessage.create({ name, email, phone, subject, message });

  try {
    await notificationService.notifyAdmins({
      title: 'New contact message',
      message: `${name || 'A visitor'} sent a contact message${subject ? ': ' + subject : ''}.`,
      type: 'account',
      link: '/admin/contact-messages'
    });
  } catch (err) {
    console.error('[CONTACT NOTIFY ERROR]', err);
  }

  const data = contact.toObject ? contact.toObject() : { ...contact };
  delete data.phone;
  res.status(201).json({ data });
}

export {
  getCourses,
  getBatchesByLevel,
  getSampleLectures,
  getTeam,
  getReviews,
  getUpcomingBatch,
  getUpcomingBatches,
  createPreRegister,
  createContact
};
