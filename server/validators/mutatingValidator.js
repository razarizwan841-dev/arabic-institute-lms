import { z } from 'zod';

const trilingual = z.object({
  en: z.string().optional(),
  ur: z.string().optional(),
  ar: z.string().optional(),
}).strict();

const trilingualRequired = z.object({
  en: z.string().min(1),
  ur: z.string().min(1),
  ar: z.string().min(1),
}).strict();

export const emptyBodySchema = z.object({}).strict();

export const contactMessageReadSchema = z.object({
  isRead: z.boolean().optional(),
}).strict();

export const admissionInquiryStatusSchema = z.object({
  status: z.string().min(1),
}).strict();

export const upcomingBatchCreateSchema = z.object({
  title: z.union([z.string().min(1), trilingualRequired]),
  levelId: z.any().optional(),
  startDate: z.string().min(1),
  isActive: z.boolean().optional(),
  isHidden: z.boolean().optional(),
}).strict();

export const upcomingBatchUpdateSchema = z.object({
  title: z.union([z.string().min(1), trilingual]).optional(),
  levelId: z.any().optional(),
  startDate: z.string().optional(),
  isActive: z.boolean().optional(),
  isHidden: z.boolean().optional(),
}).strict();

export const upcomingBatchHiddenSchema = z.object({
  isHidden: z.boolean(),
}).strict();

export const teamMemberCreateSchema = z.object({
  name: trilingualRequired,
  roleTitle: trilingualRequired,
  bio: trilingual.optional(),
  photoUrl: z.string().optional().nullable(),
  isFounder: z.boolean().optional(),
  isVisible: z.boolean().optional(),
  order: z.number().optional(),
}).strict();

export const teamMemberUpdateSchema = z.object({
  name: trilingual.optional(),
  roleTitle: trilingual.optional(),
  bio: trilingual.optional(),
  photoUrl: z.string().optional().nullable(),
  isFounder: z.boolean().optional(),
  isVisible: z.boolean().optional(),
  order: z.number().optional(),
}).strict();

export const bookPresignSchema = z.object({
  fileName: z.string().min(1).optional(),
  contentType: z.string().min(1).optional(),
  sizeBytes: z.number().int().positive().optional(),
  levelId: z.string().min(1),
  title: z.string().optional(),
  isPublic: z.boolean().optional(),
}).strict();

export const bookConfirmSchema = z.object({
  fileKey: z.string().min(1).optional(),
  uploadKey: z.string().min(1).optional(),
  levelId: z.string().min(1).optional(),
  title: z.string().optional(),
  fileName: z.string().optional(),
  contentType: z.string().optional(),
  sizeBytes: z.number().int().positive().optional(),
  isPublic: z.boolean().optional(),
}).strict();

export const bookHiddenSchema = z.object({
  isHidden: z.boolean(),
}).strict();

export const reviewVideoPresignSchema = z.object({
  fileName: z.string().min(1).optional(),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  durationSeconds: z.number().min(0).optional(),
}).strict();

export const reviewVideoConfirmSchema = z.object({
  uploadKey: z.string().min(1),
  studentName: z.string().trim().min(1),
  caption: z.string().optional(),
  levelLabel: z.string().optional(),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  durationSeconds: z.number().min(0).optional(),
}).strict();

export const studentLeaveCreateSchema = z.object({
  date: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  reason: z.string().optional(),
  type: z.string().optional(),
}).strict();

export const teacherLeaveCreateSchema = z.object({
  date: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  reason: z.string().optional(),
  type: z.string().optional(),
}).strict();

export const teacherLeaveDecisionSchema = z.object({
  status: z.string().optional(),
  reason: z.string().optional(),
  decision: z.string().optional(),
  note: z.string().optional(),
}).strict();

export const teacherAttendanceRecordSchema = z.object({
  date: z.string().optional(),
  records: z.array(z.any()).optional(),
  students: z.array(z.any()).optional(),
  attendance: z.array(z.any()).optional(),
  status: z.string().optional(),
  present: z.any().optional(),
}).strict();

export const assignmentCreateSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  details: z.string().optional(),
  batchId: z.string().optional(),
  levelId: z.string().optional(),
  dueDate: z.string().optional().nullable(),
  targetType: z.string().optional(),
  targetId: z.string().optional(),
  studentId: z.string().optional(),
  attachments: z.array(z.any()).optional(),
}).strict();

export const submissionReviewSchema = z.object({
  status: z.string().optional(),
  decision: z.string().optional(),
  feedback: z.string().optional(),
  marks: z.any().optional(),
  grade: z.any().optional(),
  reviewedAt: z.string().optional(),
}).strict();

export const progressCompleteSchema = z.object({
  lessonId: z.string().optional(),
  studentId: z.string().optional(),
  batchId: z.string().optional(),
  completed: z.boolean().optional(),
}).strict();
