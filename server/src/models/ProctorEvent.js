import mongoose from 'mongoose';

const proctorEventSchema = new mongoose.Schema({
  attemptId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ExamAttempt',
    required: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  eventType: {
    type: String,
    enum: ['FOCUS_LOST', 'TAB_SWITCH', 'FULLSCREEN_EXIT'],
    default: 'FOCUS_LOST'
  },
  clientEventId: {
    type: String,
    required: true,
    trim: true
  },
  recordedAt: {
    type: Date,
    default: Date.now
  },
  returnedAt: {
    type: Date,
    default: null
  },
  awayDurationMs: {
    type: Number,
    default: null
  },
  isLongAbsence: {
    type: Boolean,
    default: false
  },
  resultViolationCount: {
    type: Number,
    default: 1
  },
  resultFlagged: {
    type: Boolean,
    default: false
  },
  resultAttemptStatus: {
    type: String,
    enum: ['ACTIVE', 'SUBMITTED'],
    default: 'ACTIVE'
  },
  screenshotData: {
    type: String, // Base64 data URL
    default: null
  },
  evidenceType: {
    type: String,
    enum: ['WEBCAM', 'SCREENSHOT', 'SCREEN_AND_WEBCAM', 'SCREEN_CAPTURE', 'INITIAL'],
    default: 'SCREENSHOT'
  }
});

// Index for idempotency
proctorEventSchema.index({ attemptId: 1, clientEventId: 1 }, { unique: true });

// Keep parent ExamAttempt consistent whenever a ProctorEvent is saved or deleted
export const syncAttemptWithProctorEvents = async (attemptId) => {
  const ExamAttempt = mongoose.model('ExamAttempt');
  const ProctorEventModel = mongoose.model('ProctorEvent');

  const [attempt, eventCount] = await Promise.all([
    ExamAttempt.findById(attemptId),
    ProctorEventModel.countDocuments({ attemptId })
  ]);

  if (!attempt) return null;

  const isFlagged = eventCount >= 3;
  const expectedProctoringStatus = isFlagged ? 'FLAGGED' : 'CLEAN';
  const shouldBeSubmitted = isFlagged && attempt.status !== 'SUBMITTED';

  if (
    attempt.focusLostCount !== eventCount ||
    attempt.isFlagged !== isFlagged ||
    attempt.proctoringStatus !== expectedProctoringStatus ||
    shouldBeSubmitted
  ) {
    attempt.focusLostCount = eventCount;
    attempt.isFlagged = isFlagged;
    attempt.proctoringStatus = expectedProctoringStatus;
    if (shouldBeSubmitted) {
      attempt.status = 'SUBMITTED';
      attempt.endTime = attempt.endTime || new Date();
    }
    await attempt.save();
  }

  return attempt;
};

proctorEventSchema.post('save', async function (doc) {
  await syncAttemptWithProctorEvents(doc.attemptId);
});

proctorEventSchema.post('findOneAndDelete', async function (doc) {
  if (doc) {
    await syncAttemptWithProctorEvents(doc.attemptId);
  }
});

proctorEventSchema.post('deleteOne', { document: true, query: false }, async function (doc) {
  if (doc) {
    await syncAttemptWithProctorEvents(doc.attemptId);
  }
});

export const ProctorEvent = mongoose.model('ProctorEvent', proctorEventSchema);
