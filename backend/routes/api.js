const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { User, Session, Subscription, Statistics, Group, Payment } = require('../models');
const sessionManager = require('../services/sessionManager');
const logger = require('../utils/logger');

// JWT middleware
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token kerak' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findByPk(decoded.userId);
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Token yaroqsiz' });
  }
};

// Login endpoint
router.post('/auth/login', async (req, res) => {
  try {
    const { telegram_id, first_name, username } = req.body;

    const [user, created] = await User.findOrCreate({
      where: { telegram_id },
      defaults: {
        first_name,
        username
      }
    });

    const token = jwt.sign(
      { userId: user.id, telegramId: user.telegram_id },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        telegram_id: user.telegram_id,
        username: user.username,
        first_name: user.first_name,
        is_admin: user.is_admin
      }
    });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

// Dashboard ma'lumotlari
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const sessions = await Session.findAll({
      where: { user_id: req.user.id },
      include: [
        {
          model: Group,
          attributes: ['id', 'title', 'members_count', 'messages_read_count', 'last_message_read']
        }
      ]
    });

    const subscription = await Subscription.findOne({
      where: {
        user_id: req.user.id,
        is_active: true
      }
    });

    const todayStats = await Statistics.findOne({
      where: {
        user_id: req.user.id,
        date: new Date().toISOString().split('T')[0]
      }
    });

    const weekStats = await Statistics.findAll({
      where: {
        user_id: req.user.id,
        date: {
          [Op.gte]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        }
      },
      order: [['date', 'ASC']]
    });

    res.json({
      sessions,
      subscription,
      todayStats,
      weekStats,
      summary: {
        totalSessions: sessions.length,
        activeSessions: sessions.filter(s => s.is_active).length,
        totalGroups: sessions.reduce((acc, s) => acc + s.Groups.length, 0),
        todayMessages: todayStats?.messages_read || 0
      }
    });
  } catch (error) {
    logger.error('Dashboard error:', error);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

// Sessionlar
router.get('/sessions', authenticateToken, async (req, res) => {
  try {
    const sessions = await Session.findAll({
      where: { user_id: req.user.id },
      include: [Group]
    });

    res.json(sessions);
  } catch (error) {
    logger.error('Get sessions error:', error);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

// Session yaratish
router.post('/sessions/create', authenticateToken, async (req, res) => {
  try {
    const { phoneNumber } = req.body;

    const sessionData = await sessionManager.createSession(req.user.id, phoneNumber);

    res.json({
      success: true,
      message: 'Kod yuborildi',
      sessionId: sessionData.sessionId
    });
  } catch (error) {
    logger.error('Create session error:', error);
    res.status(500).json({ error: 'Session yaratishda xatolik' });
  }
});

// Kodni tasdiqlash
router.post('/sessions/verify', authenticateToken, async (req, res) => {
  try {
    const { sessionId, code } = req.body;

    const session = await sessionManager.verifySession(sessionId, code);

    res.json({
      success: true,
      session
    });
  } catch (error) {
    logger.error('Verify session error:', error);
    res.status(500).json({ error: 'Kod tasdiqlashda xatolik' });
  }
});

// Session to'xtatish
router.post('/sessions/:id/stop', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Session topilmadi' });
    }

    await sessionManager.stopSession(session.id);

    res.json({ success: true });
  } catch (error) {
    logger.error('Stop session error:', error);
    res.status(500).json({ error: 'Session to\'xtatishda xatolik' });
  }
});

// Statistika
router.get('/statistics', authenticateToken, async (req, res) => {
  try {
    const { period = 'week' } = req.query;

    let dateFilter;
    switch (period) {
      case 'day':
        dateFilter = new Date().toISOString().split('T')[0];
        break;
      case 'week':
        dateFilter = {
          [Op.gte]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        };
        break;
      case 'month':
        dateFilter = {
          [Op.gte]: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        };
        break;
    }

    const stats = await Statistics.findAll({
      where: {
        user_id: req.user.id,
        date: dateFilter
      },
      order: [['date', 'ASC']]
    });

    res.json(stats);
  } catch (error) {
    logger.error('Get statistics error:', error);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

// Guruhlar
router.get('/groups', authenticateToken, async (req, res) => {
  try {
    const sessions = await Session.findAll({
      where: { user_id: req.user.id },
      include: [Group]
    });

    const allGroups = sessions.flatMap(s => s.Groups);

    res.json(allGroups);
  } catch (error) {
    logger.error('Get groups error:', error);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

// To'lovlar tarixi
router.get('/payments', authenticateToken, async (req, res) => {
  try {
    const payments = await Payment.findAll({
      where: { user_id: req.user.id },
      order: [['created_at', 'DESC']]
    });

    res.json(payments);
  } catch (error) {
    logger.error('Get payments error:', error);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

// Admin routes
router.get('/admin/stats', authenticateToken, async (req, res) => {
  if (!req.user.is_admin) {
    return res.status(403).json({ error: 'Ruxsat yo\'q' });
  }

  try {
    const totalUsers = await User.count();
    const activeSessions = await Session.count({ where: { is_active: true } });
    const totalPayments = await Payment.sum('amount', {
      where: { status: 'completed' }
    });

    const recentPayments = await Payment.findAll({
      include: [User],
      order: [['created_at', 'DESC']],
      limit: 10
    });

    const activeUsers = await User.findAll({
      include: [{
        model: Session,
        where: { is_active: true },
        required: true
      }],
      limit: 10
    });

    res.json({
      summary: {
        totalUsers,
        activeSessions,
        totalRevenue: totalPayments || 0
      },
      recentPayments,
      activeUsers
    });
  } catch (error) {
    logger.error('Admin stats error:', error);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

module.exports = router;