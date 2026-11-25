import express from 'express';
import {
  getMetrics,
  listUsers,
  createUser,
  updateUser,
  deactivateUser,
  reactivateUser,
  deleteUser,
  listExams,
  createExamDefinition,
  reviseExamDefinition,
  deactivateExam,
  reactivateExam,
  getExamQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  getExamAttempts,
  getAttemptDetails,
  deleteAttempt,
  getExamStatistics,
  getProctorEvents,
  getEventEvidence
} from '../controllers/adminController.js';
import { verifyToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.use(verifyToken);
router.use(requireAdmin);

// Dashboard overview
router.get('/metrics', getMetrics);

// Users
router.get('/users', listUsers);
router.post('/users', createUser);
router.put('/users/:userId', updateUser);
router.post('/users/:userId/deactivate', deactivateUser);
router.post('/users/:userId/reactivate', reactivateUser);
router.delete('/users/:userId', deleteUser);

// Exams
router.get('/exams', listExams);
router.post('/exams', createExamDefinition);
router.post('/exams/:examId/revisions', reviseExamDefinition);
router.delete('/exams/:examId', deactivateExam);
router.post('/exams/:examId/reactivate', reactivateExam);

// Question Bank
router.get('/exams/:examId/questions', getExamQuestions);
router.post('/exams/:examId/questions', createQuestion);
router.put('/questions/:questionId', updateQuestion);
router.delete('/questions/:questionId', deleteQuestion);

// Attempts & Results
router.get('/exams/:examId/attempts', getExamAttempts);
router.get('/attempts/:attemptId/details', getAttemptDetails);
router.delete('/attempts/:attemptId', deleteAttempt);

// Statistics
router.get('/exams/:examId/statistics', getExamStatistics);

// Proctoring
router.get('/attempts/:attemptId/events', getProctorEvents);
router.get('/events/:eventId/evidence', getEventEvidence);

export default router;
