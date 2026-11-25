import express from 'express';
import {
  listAvailableExams,
  listHistory,
  startOrResumeExam,
  getAttemptQuestions,
  getAttemptAnswers,
  saveAnswer,
  submitExam,
  recordEvent,
  uploadEvidence,
  recordReturn
} from '../controllers/studentController.js';
import { verifyToken, requireStudent } from '../middleware/auth.js';

const router = express.Router();

router.use(verifyToken);
router.use(requireStudent);

router.get('/exams', listAvailableExams);
router.get('/history', listHistory);
router.post('/exams/:examId/attempts', startOrResumeExam);
router.get('/attempts/:attemptId/questions', getAttemptQuestions);
router.get('/attempts/:attemptId/answers', getAttemptAnswers);
router.post('/attempts/:attemptId/answers', saveAnswer);
router.post('/attempts/:attemptId/submit', submitExam);
router.post('/attempts/:attemptId/events', recordEvent);
router.post('/attempts/:attemptId/events/:eventId/proctor-evidence', uploadEvidence);
router.post('/attempts/:attemptId/events/:eventId/return', recordReturn);

export default router;
