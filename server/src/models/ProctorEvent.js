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

export const ProctorEvent = mongoose.model('ProctorEvent', proctorEventSchema);
