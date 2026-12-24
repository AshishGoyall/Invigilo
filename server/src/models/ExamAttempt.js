import mongoose from 'mongoose';

const studentAnswerSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Question',
    required: true
  },
  selectedOptions: [{
    type: Number
  }],
  isCorrect: {
    type: Boolean,
    default: null
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const examAttemptSchema = new mongoose.Schema({
  examId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  startTime: {
    type: Date,
    required: true,
    default: Date.now
  },
  endTime: {
    type: Date,
    default: null
  },
  score: {
    type: Number,
    default: null
  },
  totalQuestions: {
    type: Number,
    default: 0
  },
  focusLostCount: {
    type: Number,
    default: 0
  },
  isFlagged: {
    type: Boolean,
    default: false
  },
  proctoringStatus: {
    type: String,
    enum: ['CLEAN', 'FLAGGED'],
    default: 'CLEAN'
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'SUBMITTED'],
    default: 'ACTIVE'
  },
  answers: [studentAnswerSchema]
}, { timestamps: true });

examAttemptSchema.index({ examId: 1, studentId: 1 }, { unique: true });

export const ExamAttempt = mongoose.model('ExamAttempt', examAttemptSchema);
