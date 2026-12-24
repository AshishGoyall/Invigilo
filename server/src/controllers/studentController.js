import { Exam } from '../models/Exam.js';
import { Question } from '../models/Question.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { ProctorEvent, syncAttemptWithProctorEvents } from '../models/ProctorEvent.js';
import { isAnswerCorrect, gradeAttempt } from '../utils/grading.js';

// List all active exams available for students
export const listAvailableExams = async (req, res) => {
  try {
    const exams = await Exam.find({ isActive: true }).sort({ createdAt: -1 });
    
    // Attach question count and active attempt status if any
    const enhancedExams = await Promise.all(exams.map(async (exam) => {
      const questionCount = await Question.countDocuments({ examId: exam._id, isActive: true });
      const attempt = await ExamAttempt.findOne({
        examId: exam._id,
        studentId: req.user._id
      }).sort({ createdAt: -1 });

      const hasActiveAttempt = attempt?.status === 'ACTIVE';
      const hasSubmittedAttempt = attempt?.status === 'SUBMITTED';

      return {
        id: exam._id,
        title: exam.title,
        durationMinutes: exam.durationMinutes,
        questionCount,
        hasActiveAttempt,
        hasSubmittedAttempt,
        activeAttemptId: hasActiveAttempt ? attempt._id : null,
        createdAt: exam.createdAt
      };
    }));

    res.json(enhancedExams);
  } catch (error) {
    console.error('listAvailableExams error:', error);
    res.status(500).json({ message: 'Error fetching available exams' });
  }
};

// List exam history for current student
export const listHistory = async (req, res) => {
  try {
    const attempts = await ExamAttempt.find({ studentId: req.user._id })
      .populate('examId', 'title durationMinutes')
      .sort({ createdAt: -1 });

    const formattedHistory = attempts.map(att => {
      const totalQuestions = att.totalQuestions || (att.answers ? att.answers.length : 0);
      const percentage = totalQuestions > 0 && att.score !== null
        ? Math.round((att.score / totalQuestions) * 100)
        : 0;

      return {
        id: att._id,
        examId: att.examId ? att.examId._id : null,
        examTitle: att.examId ? att.examId.title : 'Deleted Exam',
        durationMinutes: att.examId ? att.examId.durationMinutes : 0,
        startTime: att.startTime,
        endTime: att.endTime,
        score: att.score,
        totalQuestions,
        percentage,
        focusLostCount: att.focusLostCount,
        isFlagged: att.isFlagged,
        proctoringStatus: att.proctoringStatus,
        status: att.status
      };
    });

    res.json(formattedHistory);
  } catch (error) {
    console.error('listHistory error:', error);
    res.status(500).json({ message: 'Error fetching exam history' });
  }
};

// Start new or resume active exam attempt
export const startOrResumeExam = async (req, res) => {
  try {
    const { examId } = req.params;
    const exam = await Exam.findById(examId);
    if (!exam || !exam.isActive) {
      return res.status(404).json({ message: 'Exam not found or inactive' });
    }

    // Check for any existing attempt (each student can only attempt each exam once)
    let attempt = await ExamAttempt.findOne({
      examId,
      studentId: req.user._id
    }).sort({ createdAt: -1 });

    const now = new Date();
    const timeLimitMs = exam.durationMinutes * 60 * 1000;

    if (attempt) {
      if (attempt.status === 'SUBMITTED') {
        return res.status(403).json({
          message: 'You have already attempted this exam. Only one attempt is allowed per student.'
        });
      }

      // Check if active attempt is expired
      const elapsed = now.getTime() - new Date(attempt.startTime).getTime();
      if (elapsed > timeLimitMs) {
        // Auto-finalize expired attempt
        const questions = await Question.find({ examId, isActive: true });
        const answersMap = {};
        attempt.answers.forEach(a => {
          answersMap[a.questionId.toString()] = a.selectedOptions;
        });
        attempt.score = gradeAttempt(questions, answersMap);
        attempt.status = 'SUBMITTED';
        attempt.endTime = new Date(new Date(attempt.startTime).getTime() + timeLimitMs);
        await attempt.save();

        return res.status(400).json({ message: 'Previous exam attempt has expired and was auto-submitted.' });
      }
    } else {
      // Create new attempt
      const questionCount = await Question.countDocuments({ examId, isActive: true });
      if (questionCount === 0) {
        return res.status(400).json({ message: 'This exam currently has no questions.' });
      }

      attempt = new ExamAttempt({
        examId,
        studentId: req.user._id,
        startTime: now,
        totalQuestions: questionCount,
        status: 'ACTIVE',
        focusLostCount: 0,
        answers: []
      });
      await attempt.save();
    }

    const elapsedMs = now.getTime() - new Date(attempt.startTime).getTime();
    const remainingSeconds = Math.max(0, Math.floor((timeLimitMs - elapsedMs) / 1000));

    res.json({
      attemptId: attempt._id,
      examId: exam._id,
      examTitle: exam.title,
      durationMinutes: exam.durationMinutes,
      startTime: attempt.startTime,
      remainingSeconds,
      focusLostCount: attempt.focusLostCount,
      isFlagged: attempt.isFlagged,
      status: attempt.status
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(403).json({
        message: 'You have already attempted this exam. Only one attempt is allowed per student.'
      });
    }
    console.error('startOrResumeExam error:', error);
    res.status(500).json({ message: 'Error starting exam' });
  }
};

// Get exam questions for active attempt (without answers!)
export const getAttemptQuestions = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const attempt = await ExamAttempt.findOne({ _id: attemptId, studentId: req.user._id });
    if (!attempt) {
      return res.status(404).json({ message: 'Exam attempt not found' });
    }
    if (attempt.status !== 'ACTIVE') {
      return res.status(400).json({ message: 'Exam attempt has already been submitted' });
    }

    const questions = await Question.find({ examId: attempt.examId, isActive: true })
      .sort({ createdAt: 1 });

    // Sanitize: never reveal isCorrect to the student during exam
    const sanitizedQuestions = questions.map((q, idx) => ({
      id: q._id,
      questionNumber: idx + 1,
      questionText: q.questionText,
      questionType: q.questionType,
      options: q.options.map(opt => ({
        optionNumber: opt.optionNumber,
        optionText: opt.optionText
      }))
    }));

    res.json(sanitizedQuestions);
  } catch (error) {
    console.error('getAttemptQuestions error:', error);
    res.status(500).json({ message: 'Error fetching questions' });
  }
};

// Get student's current saved answers
export const getAttemptAnswers = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const attempt = await ExamAttempt.findOne({ _id: attemptId, studentId: req.user._id });
    if (!attempt) {
      return res.status(404).json({ message: 'Exam attempt not found' });
    }
    if (attempt.status !== 'ACTIVE') {
      return res.status(400).json({ message: 'Exam attempt has already been submitted' });
    }

    const answersMap = {};
    attempt.answers.forEach(a => {
      answersMap[a.questionId.toString()] = a.selectedOptions;
    });

    res.json(answersMap);
  } catch (error) {
    console.error('getAttemptAnswers error:', error);
    res.status(500).json({ message: 'Error fetching answers' });
  }
};

// Autosave an answer for a specific question
export const saveAnswer = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { questionId, selectedOptions } = req.body;

    const attempt = await ExamAttempt.findOne({ _id: attemptId, studentId: req.user._id });
    if (!attempt) {
      return res.status(404).json({ message: 'Exam attempt not found' });
    }
    if (attempt.status !== 'ACTIVE') {
      return res.status(400).json({ message: 'Exam attempt has already been submitted' });
    }

    if (attempt.status !== 'ACTIVE') {
      return res.status(400).json({ message: 'Attempt is already submitted or finalized' });
    }

    // Verify time limit
    const exam = await Exam.findById(attempt.examId);
    const elapsed = Date.now() - new Date(attempt.startTime).getTime();
    if (elapsed > exam.durationMinutes * 60 * 1000) {
      return res.status(400).json({ message: 'Exam time has expired' });
    }

    // Validate selectedOptions
    const question = await Question.findById(questionId);
    if (!question || question.examId.toString() !== attempt.examId.toString()) {
      return res.status(400).json({ message: 'Invalid question for this exam' });
    }

    // Update or insert answer
    const existingIndex = attempt.answers.findIndex(a => a.questionId.toString() === questionId);
    if (existingIndex > -1) {
      attempt.answers[existingIndex].selectedOptions = selectedOptions || [];
      attempt.answers[existingIndex].timestamp = new Date();
    } else {
      attempt.answers.push({
        questionId,
        selectedOptions: selectedOptions || [],
        timestamp: new Date()
      });
    }

    await attempt.save();
    res.json({ success: true, message: 'Answer saved' });
  } catch (error) {
    console.error('saveAnswer error:', error);
    res.status(500).json({ message: 'Error saving answer' });
  }
};

// Submit and grade the exam
export const submitExam = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const attempt = await ExamAttempt.findOne({ _id: attemptId, studentId: req.user._id });
    if (!attempt) {
      return res.status(404).json({ message: 'Exam attempt not found' });
    }

    if (attempt.status === 'SUBMITTED' && attempt.score !== null) {
      return res.json({
        score: attempt.score,
        totalQuestions: attempt.totalQuestions,
        status: attempt.status,
        message: 'Exam was already submitted'
      });
    }

    const questions = await Question.find({ examId: attempt.examId, isActive: true });
    const answersMap = {};
    attempt.answers.forEach(a => {
      answersMap[a.questionId.toString()] = a.selectedOptions;
    });

    // Score questions
    let score = 0;
    attempt.answers.forEach(ans => {
      const q = questions.find(item => item._id.toString() === ans.questionId.toString());
      if (q) {
        const correct = isAnswerCorrect(q, ans.selectedOptions);
        ans.isCorrect = correct;
        if (correct) score++;
      }
    });

    attempt.score = score;
    attempt.totalQuestions = questions.length;
    attempt.status = 'SUBMITTED';
    attempt.endTime = new Date();

    await attempt.save();

    res.json({
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      status: attempt.status,
      isFlagged: attempt.isFlagged,
      proctoringStatus: attempt.proctoringStatus
    });
  } catch (error) {
    console.error('submitExam error:', error);
    res.status(500).json({ message: 'Error submitting exam' });
  }
};

// Record focus loss / anti-cheat violation (3-Strike rule)
export const recordEvent = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { eventType = 'FOCUS_LOST', clientEventId, screenshotData, evidenceType = 'SCREEN_AND_WEBCAM' } = req.body;

    if (!clientEventId) {
      return res.status(400).json({ message: 'clientEventId is required for idempotency' });
    }

    const attempt = await ExamAttempt.findOne({ _id: attemptId, studentId: req.user._id });
    if (!attempt) {
      return res.status(404).json({ message: 'Exam attempt not found' });
    }

    // Check for existing event with same clientEventId
    const existing = await ProctorEvent.findOne({ attemptId, clientEventId });
    if (existing) {
      // If client is sending screenshot for existing event, update it
      if (screenshotData && !existing.screenshotData) {
        existing.screenshotData = screenshotData;
        existing.evidenceType = evidenceType;
        await existing.save();
      }
      return res.json({
        eventId: existing._id,
        violationCount: existing.resultViolationCount,
        isFlagged: existing.resultFlagged,
        attemptStatus: existing.resultAttemptStatus
      });
    }

    if (attempt.status !== 'ACTIVE') {
      return res.status(400).json({ message: 'Cannot record incident on finalized attempt' });
    }

    // Atomically increment focusLostCount only while attempt is ACTIVE
    const updatedAttempt = await ExamAttempt.findOneAndUpdate(
      { _id: attemptId, studentId: req.user._id, status: 'ACTIVE' },
      { $inc: { focusLostCount: 1 } },
      { new: true }
    );

    if (!updatedAttempt) {
      return res.status(400).json({ message: 'Cannot record incident on finalized attempt' });
    }

    const newViolationCount = updatedAttempt.focusLostCount;
    const isNowFlagged = updatedAttempt.isFlagged || newViolationCount >= 3;
    let newAttemptStatus = updatedAttempt.status;

    updatedAttempt.isFlagged = isNowFlagged;
    updatedAttempt.proctoringStatus = isNowFlagged ? 'FLAGGED' : 'CLEAN';

    // Strike 3: Auto-submit and lock exam
    if (newViolationCount >= 3) {
      newAttemptStatus = 'SUBMITTED';
      updatedAttempt.status = 'SUBMITTED';
      updatedAttempt.endTime = updatedAttempt.endTime || new Date();

      const questions = await Question.find({ examId: updatedAttempt.examId, isActive: true });
      const answersMap = {};
      updatedAttempt.answers.forEach(a => {
        answersMap[a.questionId.toString()] = a.selectedOptions;
      });
      updatedAttempt.score = gradeAttempt(questions, answersMap);
    }

    await updatedAttempt.save();

    // Create ProctorEvent record with exact snapshot from updatedAttempt
    try {
      const event = new ProctorEvent({
        attemptId,
        studentId: req.user._id,
        eventType,
        clientEventId,
        recordedAt: new Date(),
        resultViolationCount: updatedAttempt.focusLostCount,
        resultFlagged: updatedAttempt.isFlagged,
        resultAttemptStatus: updatedAttempt.status,
        screenshotData: screenshotData || null,
        evidenceType: evidenceType || 'SCREENSHOT'
      });
      await event.save();

      return res.json({
        eventId: event._id,
        violationCount: event.resultViolationCount,
        isFlagged: event.resultFlagged,
        attemptStatus: event.resultAttemptStatus
      });
    } catch (saveError) {
      // Reconcile ExamAttempt with persisted ProctorEvents if event save failed
      await syncAttemptWithProctorEvents(attemptId);

      // Handle concurrent duplicate clientEventId idempotently
      if (saveError.code === 11000) {
        const concurrentExisting = await ProctorEvent.findOne({ attemptId, clientEventId });
        if (concurrentExisting) {
          return res.json({
            eventId: concurrentExisting._id,
            violationCount: concurrentExisting.resultViolationCount,
            isFlagged: concurrentExisting.resultFlagged,
            attemptStatus: concurrentExisting.resultAttemptStatus
          });
        }
      }
      throw saveError;
    }
  } catch (error) {
    console.error('recordEvent error:', error);
    res.status(500).json({ message: 'Error recording proctor incident' });
  }
};

// Upload webcam photo or screenshot evidence for a proctor event
export const uploadEvidence = async (req, res) => {
  try {
    const { attemptId, eventId } = req.params;
    const { screenshotData, evidenceType = 'WEBCAM' } = req.body;

    if (!screenshotData) {
      return res.status(400).json({ message: 'screenshotData (base64) is required' });
    }

    const event = await ProctorEvent.findOne({ _id: eventId, attemptId, studentId: req.user._id });
    if (!event) {
      return res.status(404).json({ message: 'Proctor event not found' });
    }

    event.screenshotData = screenshotData;
    event.evidenceType = evidenceType;
    await event.save();

    res.json({ success: true, message: 'Proctor evidence uploaded' });
  } catch (error) {
    console.error('uploadEvidence error:', error);
    res.status(500).json({ message: 'Error uploading evidence' });
  }
};

// Record student returning to focus
export const recordReturn = async (req, res) => {
  try {
    const { attemptId, eventId } = req.params;
    const event = await ProctorEvent.findOne({ _id: eventId, attemptId, studentId: req.user._id });
    if (!event) {
      return res.status(404).json({ message: 'Proctor event not found' });
    }

    const now = new Date();
    event.returnedAt = now;
    event.awayDurationMs = now.getTime() - new Date(event.recordedAt).getTime();
    if (event.awayDurationMs > 30000) {
      event.isLongAbsence = true;
    }

    await event.save();
    res.json({ success: true, awayDurationMs: event.awayDurationMs, isLongAbsence: event.isLongAbsence });
  } catch (error) {
    console.error('recordReturn error:', error);
    res.status(500).json({ message: 'Error recording return' });
  }
};
