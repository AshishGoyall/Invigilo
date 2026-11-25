import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Exam } from '../models/Exam.js';
import { Question } from '../models/Question.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { ProctorEvent } from '../models/ProctorEvent.js';

// Summary metrics
export const getMetrics = async (req, res) => {
  try {
    const [totalUsers, totalExams, totalAttempts] = await Promise.all([
      User.countDocuments(),
      Exam.countDocuments(),
      ExamAttempt.countDocuments()
    ]);

    res.json({ totalUsers, totalExams, totalAttempts });
  } catch (error) {
    console.error('getMetrics error:', error);
    res.status(500).json({ message: 'Error loading metrics' });
  }
};

// ----------------- USER MANAGEMENT -----------------

export const listUsers = async (req, res) => {
  try {
    const { search } = req.query;
    let query = {};
    if (search) {
      const regex = new RegExp(search, 'i');
      query = {
        $or: [
          { username: regex },
          { fullName: regex },
          { enrollmentNumber: regex },
          { section: regex }
        ]
      };
    }

    const users = await User.find(query).select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    console.error('listUsers error:', error);
    res.status(500).json({ message: 'Error fetching users' });
  }
};

export const createUser = async (req, res) => {
  try {
    const { username, password, fullName, enrollmentNumber, section, role } = req.body;

    if (!username || !password || !fullName || !role) {
      return res.status(400).json({ message: 'Username, password, full name, and role are required' });
    }

    const existing = await User.findOne({ username: username.toLowerCase().trim() });
    if (existing) {
      return res.status(400).json({ message: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      username: username.toLowerCase().trim(),
      password: hashedPassword,
      fullName: fullName.trim(),
      enrollmentNumber: enrollmentNumber ? enrollmentNumber.trim() : null,
      section: section ? section.trim() : null,
      role,
      isActive: true
    });

    await user.save();
    res.status(201).json({
      id: user._id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      enrollmentNumber: user.enrollmentNumber,
      section: user.section,
      isActive: user.isActive
    });
  } catch (error) {
    console.error('createUser error:', error);
    res.status(500).json({ message: 'Error creating user' });
  }
};

export const updateUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { fullName, enrollmentNumber, section, role, password } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (fullName) user.fullName = fullName.trim();
    if (enrollmentNumber !== undefined) user.enrollmentNumber = enrollmentNumber;
    if (section !== undefined) user.section = section;
    if (role) user.role = role;
    if (password && password.trim().length > 0) {
      user.password = await bcrypt.hash(password, 10);
    }

    await user.save();
    res.json({ message: 'User updated successfully' });
  } catch (error) {
    console.error('updateUser error:', error);
    res.status(500).json({ message: 'Error updating user' });
  }
};

export const deactivateUser = async (req, res) => {
  try {
    const { userId } = req.params;
    await User.findByIdAndUpdate(userId, { isActive: false });
    res.json({ message: 'User deactivated' });
  } catch (error) {
    res.status(500).json({ message: 'Error deactivating user' });
  }
};

export const reactivateUser = async (req, res) => {
  try {
    const { userId } = req.params;
    await User.findByIdAndUpdate(userId, { isActive: true });
    res.json({ message: 'User reactivated' });
  } catch (error) {
    res.status(500).json({ message: 'Error reactivating user' });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;
    await User.findByIdAndDelete(userId);
    res.json({ message: 'User deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting user' });
  }
};

// ----------------- EXAM MANAGEMENT -----------------

export const listExams = async (req, res) => {
  try {
    const exams = await Exam.find().populate('createdBy', 'username fullName').sort({ createdAt: -1 });

    const enhancedExams = await Promise.all(exams.map(async (exam) => {
      const [questionCount, attemptCount] = await Promise.all([
        Question.countDocuments({ examId: exam._id, isActive: true }),
        ExamAttempt.countDocuments({ examId: exam._id })
      ]);

      return {
        id: exam._id,
        title: exam.title,
        durationMinutes: exam.durationMinutes,
        versionNumber: exam.versionNumber,
        supersedesExamId: exam.supersedesExamId,
        isActive: exam.isActive,
        createdAt: exam.createdAt,
        createdBy: exam.createdBy ? exam.createdBy.fullName : 'Admin',
        questionCount,
        attemptCount
      };
    }));

    res.json(enhancedExams);
  } catch (error) {
    console.error('listExams error:', error);
    res.status(500).json({ message: 'Error fetching exams' });
  }
};

export const createExamDefinition = async (req, res) => {
  try {
    const { title, durationMinutes, questions = [] } = req.body;

    if (!title || !durationMinutes) {
      return res.status(400).json({ message: 'Title and duration are required' });
    }

    const exam = new Exam({
      title: title.trim(),
      durationMinutes: Number(durationMinutes),
      createdBy: req.user._id,
      versionNumber: 1,
      isActive: true
    });
    await exam.save();

    // Create questions if provided
    if (questions.length > 0) {
      const questionDocs = questions.map(q => ({
        examId: exam._id,
        questionText: q.questionText,
        questionType: q.questionType || 'SINGLE',
        options: q.options || [],
        isActive: true
      }));
      await Question.insertMany(questionDocs);
    }

    res.status(201).json({ id: exam._id, message: 'Exam created successfully' });
  } catch (error) {
    console.error('createExamDefinition error:', error);
    res.status(500).json({ message: 'Error creating exam' });
  }
};

export const reviseExamDefinition = async (req, res) => {
  try {
    const { examId } = req.params;
    const { title, durationMinutes, questions } = req.body;

    const oldExam = await Exam.findById(examId);
    if (!oldExam) {
      return res.status(404).json({ message: 'Original exam not found' });
    }

    // Deactivate old exam
    oldExam.isActive = false;
    await oldExam.save();

    // Create new revised version
    const newExam = new Exam({
      title: title ? title.trim() : oldExam.title,
      durationMinutes: durationMinutes ? Number(durationMinutes) : oldExam.durationMinutes,
      createdBy: req.user._id,
      versionNumber: oldExam.versionNumber + 1,
      supersedesExamId: oldExam._id,
      isActive: true
    });
    await newExam.save();

    // Copy or use new questions
    if (questions && questions.length > 0) {
      const questionDocs = questions.map(q => ({
        examId: newExam._id,
        questionText: q.questionText,
        questionType: q.questionType || 'SINGLE',
        options: q.options || [],
        isActive: true
      }));
      await Question.insertMany(questionDocs);
    } else {
      // Clone old questions to new exam
      const oldQuestions = await Question.find({ examId: oldExam._id, isActive: true });
      const clonedQuestions = oldQuestions.map(q => ({
        examId: newExam._id,
        questionText: q.questionText,
        questionType: q.questionType,
        options: q.options,
        isActive: true
      }));
      await Question.insertMany(clonedQuestions);
    }

    res.json({ id: newExam._id, version: newExam.versionNumber, message: 'Exam revised successfully' });
  } catch (error) {
    console.error('reviseExamDefinition error:', error);
    res.status(500).json({ message: 'Error revising exam' });
  }
};

export const deactivateExam = async (req, res) => {
  try {
    const { examId } = req.params;
    await Exam.findByIdAndUpdate(examId, { isActive: false });
    res.json({ message: 'Exam deactivated' });
  } catch (error) {
    res.status(500).json({ message: 'Error deactivating exam' });
  }
};

export const reactivateExam = async (req, res) => {
  try {
    const { examId } = req.params;
    await Exam.findByIdAndUpdate(examId, { isActive: true });
    res.json({ message: 'Exam reactivated' });
  } catch (error) {
    res.status(500).json({ message: 'Error reactivating exam' });
  }
};

// ----------------- QUESTION MANAGEMENT -----------------

export const getExamQuestions = async (req, res) => {
  try {
    const { examId } = req.params;
    const questions = await Question.find({ examId, isActive: true }).sort({ createdAt: 1 });
    res.json(questions);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching exam questions' });
  }
};

export const createQuestion = async (req, res) => {
  try {
    const { examId } = req.params;
    const { questionText, questionType, options } = req.body;

    if (!questionText || !options || options.length < 2) {
      return res.status(400).json({ message: 'Question text and at least 2 options are required' });
    }

    const question = new Question({
      examId,
      questionText: questionText.trim(),
      questionType: questionType || 'SINGLE',
      options,
      isActive: true
    });
    await question.save();

    res.status(201).json(question);
  } catch (error) {
    console.error('createQuestion error:', error);
    res.status(500).json({ message: 'Error creating question' });
  }
};

export const updateQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const { questionText, questionType, options } = req.body;

    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }

    if (questionText) question.questionText = questionText.trim();
    if (questionType) question.questionType = questionType;
    if (options) question.options = options;

    await question.save();
    res.json(question);
  } catch (error) {
    res.status(500).json({ message: 'Error updating question' });
  }
};

export const deleteQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    await Question.findByIdAndUpdate(questionId, { isActive: false });
    res.json({ message: 'Question deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting question' });
  }
};

// ----------------- ATTEMPTS & GRADING REVIEW -----------------

export const getExamAttempts = async (req, res) => {
  try {
    const { examId } = req.params;
    const attempts = await ExamAttempt.find({ examId })
      .populate('studentId', 'username fullName enrollmentNumber section')
      .populate('examId', 'title durationMinutes')
      .sort({ createdAt: -1 });

    const formatted = attempts.map(att => {
      const totalQuestions = att.totalQuestions || 0;
      const percentage = totalQuestions > 0 && att.score !== null
        ? Math.round((att.score / totalQuestions) * 100)
        : 0;

      return {
        id: att._id,
        student: att.studentId ? {
          id: att.studentId._id,
          username: att.studentId.username,
          fullName: att.studentId.fullName,
          enrollmentNumber: att.studentId.enrollmentNumber,
          section: att.studentId.section
        } : null,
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

    res.json(formatted);
  } catch (error) {
    console.error('getExamAttempts error:', error);
    res.status(500).json({ message: 'Error fetching attempts' });
  }
};

export const getAttemptDetails = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const attempt = await ExamAttempt.findById(attemptId)
      .populate('studentId', 'username fullName enrollmentNumber section')
      .populate('examId', 'title durationMinutes');

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    const questions = await Question.find({ examId: attempt.examId._id }).sort({ createdAt: 1 });

    const answersMap = {};
    attempt.answers.forEach(a => {
      answersMap[a.questionId.toString()] = a.selectedOptions || [];
    });

    const questionDetails = questions.map((q, idx) => {
      const selected = answersMap[q._id.toString()] || [];
      const correctOptions = q.options.filter(o => o.isCorrect).map(o => o.optionNumber);
      
      let isCorrect = false;
      if (q.questionType === 'MULTI') {
        const sortedSelected = [...selected].sort((a, b) => a - b);
        const sortedCorrect = [...correctOptions].sort((a, b) => a - b);
        isCorrect = sortedSelected.length === sortedCorrect.length &&
                    sortedSelected.every((val, index) => val === sortedCorrect[index]);
      } else {
        isCorrect = selected.length === 1 && correctOptions.includes(selected[0]);
      }

      return {
        questionId: q._id,
        questionNumber: idx + 1,
        questionText: q.questionText,
        questionType: q.questionType,
        options: q.options,
        studentSelectedOptions: selected,
        correctOptions,
        isCorrect
      };
    });

    res.json({
      attemptId: attempt._id,
      examTitle: attempt.examId.title,
      student: attempt.studentId,
      startTime: attempt.startTime,
      endTime: attempt.endTime,
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      focusLostCount: attempt.focusLostCount,
      isFlagged: attempt.isFlagged,
      proctoringStatus: attempt.proctoringStatus,
      status: attempt.status,
      questionDetails
    });
  } catch (error) {
    console.error('getAttemptDetails error:', error);
    res.status(500).json({ message: 'Error loading attempt details' });
  }
};

export const deleteAttempt = async (req, res) => {
  try {
    const { attemptId } = req.params;
    await ExamAttempt.findByIdAndDelete(attemptId);
    await ProctorEvent.deleteMany({ attemptId });
    res.json({ message: 'Attempt and associated proctor logs deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting attempt' });
  }
};

// ----------------- STATISTICS -----------------

export const getExamStatistics = async (req, res) => {
  try {
    const { examId } = req.params;
    const exam = await Exam.findById(examId);
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }

    const attempts = await ExamAttempt.find({ examId, status: 'SUBMITTED' });
    const questions = await Question.find({ examId, isActive: true });

    const totalSubmissions = attempts.length;
    if (totalSubmissions === 0) {
      return res.json({
        examTitle: exam.title,
        totalAttempts: 0,
        averageScore: 0,
        averagePercentage: 0,
        highestScore: 0,
        lowestScore: 0,
        passRate: 0,
        questionStats: []
      });
    }

    const scores = attempts.map(a => a.score || 0);
    const totalQuestions = questions.length;
    const sum = scores.reduce((acc, s) => acc + s, 0);
    const avgScore = sum / totalSubmissions;
    const avgPercentage = totalQuestions > 0 ? Math.round((avgScore / totalQuestions) * 100) : 0;
    const highestScore = Math.max(...scores);
    const lowestScore = Math.min(...scores);
    const passedCount = attempts.filter(a => totalQuestions > 0 && (a.score / totalQuestions) >= 0.5).length;
    const passRate = Math.round((passedCount / totalSubmissions) * 100);

    // Per-question stats
    const questionStats = questions.map((q, idx) => {
      let correctCount = 0;
      attempts.forEach(att => {
        const ans = att.answers.find(a => a.questionId.toString() === q._id.toString());
        if (ans && ans.isCorrect) {
          correctCount++;
        }
      });

      return {
        questionId: q._id,
        questionNumber: idx + 1,
        questionText: q.questionText,
        questionType: q.questionType,
        correctAnswersCount: correctCount,
        accuracyPercentage: Math.round((correctCount / totalSubmissions) * 100)
      };
    });

    res.json({
      examTitle: exam.title,
      totalAttempts: totalSubmissions,
      averageScore: Number(avgScore.toFixed(2)),
      averagePercentage: avgPercentage,
      highestScore,
      lowestScore,
      passRate,
      questionStats
    });
  } catch (error) {
    console.error('getExamStatistics error:', error);
    res.status(500).json({ message: 'Error computing exam statistics' });
  }
};

// ----------------- PROCTORING & EVIDENCE -----------------

export const getProctorEvents = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const events = await ProctorEvent.find({ attemptId }).sort({ recordedAt: 1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching proctor events' });
  }
};

export const getEventEvidence = async (req, res) => {
  try {
    const { eventId } = req.params;
    const event = await ProctorEvent.findById(eventId).select('screenshotData evidenceType recordedAt eventType');
    if (!event || !event.screenshotData) {
      return res.status(404).json({ message: 'Evidence not found for this event' });
    }
    res.json(event);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching event evidence' });
  }
};
