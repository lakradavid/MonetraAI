// Vercel serverless entry point — exports the Express app without calling app.listen()
require('dotenv').config();
require('express-async-errors');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const connectDB = require('../src/config/db');
const errorHandler = require('../src/middleware/errorHandler');

const authRoutes = require('../src/routes/authRoutes');
const transactionRoutes = require('../src/routes/transactionRoutes');
const dashboardRoutes = require('../src/routes/dashboardRoutes');
const budgetRoutes = require('../src/routes/budgetRoutes');
const savingsGoalRoutes = require('../src/routes/savingsGoalRoutes');
const statementRoutes = require('../src/routes/statementRoutes');
const aiRoutes = require('../src/routes/aiRoutes');

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : true,
    credentials: true,
  })
);

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/savings-goals', savingsGoalRoutes);
app.use('/api/statements', statementRoutes);
app.use('/api/ai', aiRoutes);

app.use((_req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use(errorHandler);

// Connect to MongoDB once (cached across warm invocations)
let isConnected = false;
const handler = async (req, res) => {
  // Health check bypasses DB requirement
  if (req.url === '/health' || req.url === '/health/' || req.url === '/api/health') {
    return res.json({ status: 'ok', service: 'monetra-ai-backend' });
  }
  if (!isConnected) {
    try {
      await connectDB();
      isConnected = true;
    } catch (err) {
      console.error('DB connection failed:', err.message);
      return res.status(503).json({ success: false, message: 'Database unavailable', error: err.message });
    }
  }
  return app(req, res);
};

module.exports = handler;
