import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import dns from 'dns';
import { User } from './models/User.js';

// DNS Fix for Windows / Atlas SRV lookups
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch (e) {}
import { Exam } from './models/Exam.js';
import { Question } from './models/Question.js';
import { ExamAttempt } from './models/ExamAttempt.js';
import { ProctorEvent } from './models/ProctorEvent.js';

dotenv.config();

const seedData = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/exasecure';
    await mongoose.connect(mongoUri);
    console.log('[Seed] Connected to MongoDB');

    // Clean existing data
    await User.deleteMany({});
    await Exam.deleteMany({});
    await Question.deleteMany({});
    await ExamAttempt.deleteMany({});
    await ProctorEvent.deleteMany({});
    console.log('[Seed] Cleared existing collections');

    // Create Admin
    const adminPassword = await bcrypt.hash('admin123', 10);
    const admin = await User.create({
      username: 'admin',
      password: adminPassword,
      fullName: 'System Administrator',
      role: 'admin',
      isActive: true
    });

    // Create Students
    const studentPassword = await bcrypt.hash('student123', 10);
    const student1 = await User.create({
      username: 'student1',
      password: studentPassword,
      fullName: 'Ashish Goyal',
      enrollmentNumber: 'EN2026001',
      section: 'CS-A',
      role: 'student',
      isActive: true
    });

    const student2 = await User.create({
      username: 'student2',
      password: studentPassword,
      fullName: 'Priya Sharma',
      enrollmentNumber: 'EN2026042',
      section: 'CS-B',
      role: 'student',
      isActive: true
    });

    console.log('[Seed] Users created: admin (pass: admin123), student1, student2 (pass: student123)');

    // Create Sample Exam 1: Computer Networks & Security
    const exam1 = await Exam.create({
      title: 'Computer Networks & Security Assessment',
      durationMinutes: 30,
      createdBy: admin._id,
      versionNumber: 1,
      isActive: true
    });

    await Question.insertMany([
      {
        examId: exam1._id,
        questionText: 'Which layer of the OSI model is responsible for end-to-end reliable transmission and flow control?',
        questionType: 'SINGLE',
        options: [
          { optionNumber: 1, optionText: 'Network Layer', isCorrect: false },
          { optionNumber: 2, optionText: 'Transport Layer', isCorrect: true },
          { optionNumber: 3, optionText: 'Data Link Layer', isCorrect: false },
          { optionNumber: 4, optionText: 'Session Layer', isCorrect: false }
        ]
      },
      {
        examId: exam1._id,
        questionText: 'Which of the following encryption algorithms are asymmetric (public-key)? (Select all that apply)',
        questionType: 'MULTI',
        options: [
          { optionNumber: 1, optionText: 'RSA', isCorrect: true },
          { optionNumber: 2, optionText: 'AES-256', isCorrect: false },
          { optionNumber: 3, optionText: 'Elliptic Curve Cryptography (ECC)', isCorrect: true },
          { optionNumber: 4, optionText: 'DES', isCorrect: false }
        ]
      },
      {
        examId: exam1._id,
        questionText: 'What is the default port used by HTTPS communication?',
        questionType: 'SINGLE',
        options: [
          { optionNumber: 1, optionText: '80', isCorrect: false },
          { optionNumber: 2, optionText: '443', isCorrect: true },
          { optionNumber: 3, optionText: '8080', isCorrect: false },
          { optionNumber: 4, optionText: '22', isCorrect: false }
        ]
      },
      {
        examId: exam1._id,
        questionText: 'Which of the following protocols operate at the Application Layer? (Select all that apply)',
        questionType: 'MULTI',
        options: [
          { optionNumber: 1, optionText: 'DNS', isCorrect: true },
          { optionNumber: 2, optionText: 'HTTP/HTTPS', isCorrect: true },
          { optionNumber: 3, optionText: 'IP (Internet Protocol)', isCorrect: false },
          { optionNumber: 4, optionText: 'SMTP', isCorrect: true }
        ]
      },
      {
        examId: exam1._id,
        questionText: 'Which security mechanism protects against Cross-Site Request Forgery (CSRF)?',
        questionType: 'SINGLE',
        options: [
          { optionNumber: 1, optionText: 'Anti-CSRF Synchronizer Tokens and SameSite Cookies', isCorrect: true },
          { optionNumber: 2, optionText: 'Disabling HTTPS', isCorrect: false },
          { optionNumber: 3, optionText: 'Storing passwords in localStorage', isCorrect: false },
          { optionNumber: 4, optionText: 'Using GET requests for sensitive data modification', isCorrect: false }
        ]
      }
    ]);

    // Create Sample Exam 2: Full-Stack JavaScript & MERN Architecture
    const exam2 = await Exam.create({
      title: 'Full-Stack JavaScript & Architecture Quiz',
      durationMinutes: 20,
      createdBy: admin._id,
      versionNumber: 1,
      isActive: true
    });

    await Question.insertMany([
      {
        examId: exam2._id,
        questionText: 'What is the primary role of Express.js in the MERN tech stack?',
        questionType: 'SINGLE',
        options: [
          { optionNumber: 1, optionText: 'Client-side component rendering and reactive state', isCorrect: false },
          { optionNumber: 2, optionText: 'Server-side HTTP routing, middleware, and REST API controllers', isCorrect: true },
          { optionNumber: 3, optionText: 'NoSQL document storage engine', isCorrect: false },
          { optionNumber: 4, optionText: 'Browser sandboxing manager', isCorrect: false }
        ]
      },
      {
        examId: exam2._id,
        questionText: 'Which React hooks are typically used for managing local state and side effects? (Select all that apply)',
        questionType: 'MULTI',
        options: [
          { optionNumber: 1, optionText: 'useState', isCorrect: true },
          { optionNumber: 2, optionText: 'useEffect', isCorrect: true },
          { optionNumber: 3, optionText: 'useExpress', isCorrect: false },
          { optionNumber: 4, optionText: 'useRef', isCorrect: true }
        ]
      }
    ]);

    console.log('[Seed] Sample exams and questions successfully created!');
    process.exit(0);
  } catch (error) {
    console.error('[Seed Error]', error);
    process.exit(1);
  }
};

seedData();
