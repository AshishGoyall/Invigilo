import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors({
  origin: '*',
  credentials: true
}));

// Generous payload limit to accommodate webcam and screenshot evidence
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', system: 'ExaSecure MERN Server', timestamp: new Date() });
});

// API Routes (matching legacy /api/v1 paths)
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/student', studentRoutes);
app.use('/api/v1/admin', adminRoutes);

// Error Handler
app.use((err, req, res, next) => {
  console.error('[Internal Error]', err);
  res.status(500).json({ message: err.message || 'Internal Server Error' });
});

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`[ExaSecure Server] Running on port ${PORT}`);
      console.log(`[ExaSecure Server] Healthcheck: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('[ExaSecure Server] Startup aborted: could not connect to MongoDB.');
    process.exit(1);
  }
};

startServer();
