const cron = require('node-cron');
const paymentService = require('../services/paymentService');
const { Session, Statistics, User } = require('../models');
const logger = require('./logger');

const jobs = [];

// Har kuni 00:00 da statistikani yangilash
const dailyStatsReset = cron.schedule('0 0 * * *', async () => {
  try {
    logger.info('Daily stats reset started');

    // Sessionlarni messages_read_today ni 0 ga o'zgartirish
    await Session.update(
      { messages_read_today: 0 },
      { where: { is_active: true } }
    );

    // Yangi statistika yozuvlarini yaratish
    const users = await User.findAll({ where: { is_active: true } });

    for (const user of users) {
      await Statistics.create({
        user_id: user.id,
        date: new Date(),
        messages_read: 0,
        groups_active: 0,
        session_uptime_minutes: 0
      });
    }

    logger.info('Daily stats reset completed');
  } catch (error) {
    logger.error('Daily stats reset error:', error);
  }
}, {
  scheduled: false
});

// Har 30 minutda muddati tugagan obunalarni tekshirish
const checkExpiredSubscriptions = cron.schedule('*/30 * * * *', async () => {
  try {
    logger.info('Checking expired subscriptions');
    await paymentService.checkExpiredSubscriptions();
  } catch (error) {
    logger.error('Check expired subscriptions error:', error);
  }
}, {
  scheduled: false
});

// Har kuni soat 10:00 da eslatma yuborish
const sendReminders = cron.schedule('0 10 * * *', async () => {
  try {
    logger.info('Sending expiration reminders');
    await paymentService.sendExpirationReminders();
  } catch (error) {
    logger.error('Send reminders error:', error);
  }
}, {
  scheduled: false
});

// Har 5 minutda session faolligini tekshirish
const checkSessionActivity = cron.schedule('*/5 * * * *', async () => {
  try {
    const inactiveSessions = await Session.findAll({
      where: {
        is_active: true,
        last_activity: {
          [Op.lt]: new Date(Date.now() - 30 * 60 * 1000) // 30 minut
        }
      }
    });

    for (const session of inactiveSessions) {
      logger.warn(`Inactive session detected: ${session.id}`);
      // Session qayta ulanishga harakat qilish
      // sessionManager.reconnectSession(session.id);
    }
  } catch (error) {
    logger.error('Check session activity error:', error);
  }
}, {
  scheduled: false
});

jobs.push(dailyStatsReset, checkExpiredSubscriptions, sendReminders, checkSessionActivity);

module.exports = {
  start() {
    jobs.forEach(job => job.start());
    logger.info('Cron jobs started');
  },

  stop() {
    jobs.forEach(job => job.stop());
    logger.info('Cron jobs stopped');
  }
};