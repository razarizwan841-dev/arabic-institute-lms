// Teacher Progress Controller (API_CONTRACT.md section 4, M4)
const Progress = require('../../models/Progress');
const Batch = require('../../models/Batch');
const Level = require('../../models/Level');
const AppError = require('../../utils/AppError');

function sameId(a, b) {
  return String(a) === String(b);
}

function startOfUtcDay(date = new Date()) {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

function isTeacherOfBatch(batch, teacherId) {
  if (sameId(batch.teacherId, teacherId)) return true;

  const today = startOfUtcDay();
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  return (batch.substitutions || []).some((entry) => {
    const entryDate = new Date(entry.date);
    return (
      sameId(entry.substituteTeacherId, teacherId) &&
      entryDate >= today &&
      entryDate < tomorrow
    );
  });
}

function parseLessonId(lessonId) {
  if (lessonId && typeof lessonId === 'object') {
    const chapterNumber = Number(lessonId.chapterNumber);
    const lessonNumber = Number(lessonId.lessonNumber);
    if (Number.isInteger(chapterNumber) && Number.isInteger(lessonNumber)) {
      return { chapterNumber, lessonNumber };
    }
  }

  const match = /^(\d+)-(\d+)$/.exec(String(lessonId || '').trim());
  if (!match) {
    throw new AppError('VALIDATION', 'lessonId must look like "chapter-lesson"', 400, [
      { field: 'lessonId', message: 'Expected "1-2" (chapterNumber-lessonNumber)' }
    ]);
  }

  return {
    chapterNumber: Number(match[1]),
    lessonNumber: Number(match[2])
  };
}

function assertLessonExists(level, lesson) {
  const chapter = (level.syllabus || []).find(
    (item) => item.chapterNumber === lesson.chapterNumber
  );
  const found = chapter && (chapter.lessons || []).find(
    (item) => item.lessonNumber === lesson.lessonNumber
  );

  if (!found) {
    throw new AppError('VALIDATION', 'Lesson does not exist in this level', 400, [
      { field: 'lessonId', message: 'Lesson not found in the level syllabus' }
    ]);
  }
}

async function findTeacherBatchForStudent(studentId, teacherId) {
  const today = startOfUtcDay();
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  return Batch.findOne({
    students: studentId,
    $or: [
      { teacherId },
      {
        substitutions: {
          $elemMatch: {
            substituteTeacherId: teacherId,
            date: { $gte: today, $lt: tomorrow }
          }
        }
      }
    ]
  });
}

async function completeForStudent(studentId, levelId, lesson) {
  const entry = {
    chapterNumber: lesson.chapterNumber,
    lessonNumber: lesson.lessonNumber,
    completedAt: new Date()
  };

  let progress = await Progress.findOne({ studentId, levelId });

  if (!progress) {
    progress = await Progress.create({
      studentId,
      levelId,
      completedLessons: [entry]
    });
    return { studentId, progressId: progress._id, added: true };
  }

  const alreadyCompleted = progress.completedLessons.some(
    (item) =>
      item.chapterNumber === lesson.chapterNumber &&
      item.lessonNumber === lesson.lessonNumber
  );

  if (alreadyCompleted) {
    return { studentId, progressId: progress._id, added: false };
  }

  progress.completedLessons.push(entry);
  await progress.save();
  return { studentId, progressId: progress._id, added: true };
}

// POST /api/teacher/progress/complete
// body: { lessonId, studentId } OR { lessonId, batchId }
exports.completeLesson = async (req, res) => {
  const lesson = parseLessonId(req.body.lessonId);

  let levelId;
  let studentIds;

  if (req.body.batchId) {
    const batch = await Batch.findById(req.body.batchId);
    if (!batch) {
      throw new AppError('NOT_FOUND', 'Batch not found', 404);
    }
    if (!isTeacherOfBatch(batch, req.user._id)) {
      throw new AppError('FORBIDDEN', 'You can only update your own batches', 403);
    }

    levelId = batch.levelId;
    studentIds = (batch.students || []).map((id) => id);
  } else if (req.body.studentId) {
    const batch = await findTeacherBatchForStudent(req.body.studentId, req.user._id);
    if (!batch) {
      throw new AppError('FORBIDDEN', 'This student is not in your batch', 403);
    }

    levelId = batch.levelId;
    studentIds = [req.body.studentId];
  } else {
    throw new AppError('VALIDATION', 'studentId or batchId is required', 400, [
      { field: 'studentId', message: 'Provide studentId or batchId' }
    ]);
  }

  const level = await Level.findById(levelId);
  if (!level) {
    throw new AppError('NOT_FOUND', 'Level not found', 404);
  }
  assertLessonExists(level, lesson);

  const students = [];
  for (const studentId of studentIds) {
    // Each student's Progress is updated at most once per lesson (idempotent).
    const result = await completeForStudent(studentId, levelId, lesson);
    students.push(result);
  }

  res.status(200).json({
    data: {
      lesson,
      updated: students.filter((item) => item.added).length,
      students
    }
  });
};
