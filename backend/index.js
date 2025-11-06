require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const socketIO = require('socket.io');
const bot = require('./bot');
const sessionManager = require('./services/sessionManager');
const apiRoutes = require('./routes/api');
const { sequelize } = require('./models');
const logger = require('./utils/logger');
const cronJobs = require('./utils/cronJobs');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
  }
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API routes
app.use('/api', apiRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// Socket.IO connection
io.on('connection', (socket) => {
  logger.info('New socket connection:', socket.id);

  socket.on('join_room', (userId) => {
    socket.join(`user_${userId}`);
    logger.info(`Socket ${socket.id} joined room: user_${userId}`);
  });

  socket.on('disconnect', () => {
    logger.info('Socket disconnected:', socket.id);
  });
});

// Session manager eventlari
sessionManager.on('messageRead', (data) => {
  io.to(`user_${data.userId}`).emit('message_read', data);
});

sessionManager.on('sessionStatusChanged', (data) => {
  io.to(`user_${data.userId}`).emit('session_status', data);
});

// Global Socket.IO obyektini export qilish
global.io = io;

// Server boshlash
async function startServer() {
  try {
    // Database ulanish
    await sequelize.authenticate();
    logger.info('Database ulandi');

    // Database sync (development)
    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync({ alter: true });
      logger.info('Database synced');
    }

    // Telegram bot
    await bot.launch();
    logger.info('Telegram bot ishga tushdi');

    // Mavjud sessionlarni qayta tiklash
    await sessionManager.restoreAllSessions();

    // Cron joblarni boshlash
    cronJobs.start();

    // Express server
    const PORT = process.env.PORT || 3001;
    server.listen(PORT, () => {
      logger.info(`Server ${PORT} portda ishlamoqda`);
    });

  } catch (error) {
    logger.error('Server boshlashda xatolik:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.once('SIGINT', async () => {
  logger.info('SIGINT signal qabul qilindi');
  await bot.stop('SIGINT');
  await sequelize.close();
  cronJobs.stop();
  server.close();
  process.exit(0);
});

process.once('SIGTERM', async () => {
  logger.info('SIGTERM signal qabul qilindi');
  await bot.stop('SIGTERM');
  await sequelize.close();
  cronJobs.stop();
  server.close();
  process.exit(0);
});

// Unhandled errors
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Server boshlash
startServer();