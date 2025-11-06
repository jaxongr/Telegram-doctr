const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { Api } = require('telegram');
const { Session, Group, User, Statistics } = require('../models');
const logger = require('../utils/logger');
const EventEmitter = require('events');

class SessionManager extends EventEmitter {
  constructor() {
    super();
    this.activeSessions = new Map();
    this.messageQueues = new Map();
  }

  /**
   * Yangi session yaratish
   */
  async createSession(userId, phoneNumber) {
    try {
      const apiId = parseInt(process.env.TELEGRAM_API_ID);
      const apiHash = process.env.TELEGRAM_API_HASH;

      const stringSession = new StringSession('');
      const client = new TelegramClient(stringSession, apiId, apiHash, {
        connectionRetries: 5,
        useWSS: true
      });

      await client.connect();

      // Kod yuborish
      const { phoneCodeHash } = await client.sendCode(
        {
          apiId,
          apiHash
        },
        phoneNumber
      );

      return {
        client,
        phoneCodeHash,
        phoneNumber,
        userId
      };
    } catch (error) {
      logger.error('Session yaratishda xatolik:', error);
      throw error;
    }
  }

  /**
   * Kodni tasdiqlash va sessionni saqlash
   */
  async verifyCode(client, phoneNumber, code, phoneCodeHash, userId) {
    try {
      await client.signInUserWithPhoneCode(
        {
          apiId: parseInt(process.env.TELEGRAM_API_ID),
          apiHash: process.env.TELEGRAM_API_HASH
        },
        {
          phoneNumber,
          phoneCodeHash,
          phoneCode: code
        }
      );

      const sessionString = client.session.save();

      // Databasega saqlash
      const session = await Session.create({
        user_id: userId,
        phone_number: phoneNumber,
        session_string: sessionString,
        is_active: true
      });

      // Guruhlarni yuklash
      await this.loadGroups(client, session.id);

      // Active sessionga qo'shish
      this.activeSessions.set(session.id, {
        client,
        sessionId: session.id,
        userId
      });

      // Auto-read xabarlarni boshlash
      await this.startMessageReader(session.id, client);

      return session;
    } catch (error) {
      logger.error('Kod tasdiqlashda xatolik:', error);
      throw error;
    }
  }

  /**
   * Mavjud sessionni qayta ulanish
   */
  async reconnectSession(sessionId) {
    try {
      const session = await Session.findByPk(sessionId);
      if (!session || !session.session_string) {
        throw new Error('Session topilmadi');
      }

      const apiId = parseInt(process.env.TELEGRAM_API_ID);
      const apiHash = process.env.TELEGRAM_API_HASH;

      const stringSession = new StringSession(session.session_string);
      const client = new TelegramClient(stringSession, apiId, apiHash, {
        connectionRetries: 5,
        useWSS: true
      });

      await client.connect();

      if (!await client.isUserAuthorized()) {
        throw new Error('Session eskirgan, qayta ulanish kerak');
      }

      // Active sessionga qo'shish
      this.activeSessions.set(sessionId, {
        client,
        sessionId,
        userId: session.user_id
      });

      // Auto-read xabarlarni boshlash
      await this.startMessageReader(sessionId, client);

      // Sessionni yangilash
      await session.update({
        is_active: true,
        last_activity: new Date()
      });

      return session;
    } catch (error) {
      logger.error('Session qayta ulanishda xatolik:', error);
      throw error;
    }
  }

  /**
   * Guruhlarni yuklash
   */
  async loadGroups(client, sessionId) {
    try {
      const dialogs = await client.getDialogs({
        limit: 500
      });

      const groups = [];

      for (const dialog of dialogs) {
        if (dialog.isGroup || dialog.isChannel) {
          const entity = dialog.entity;

          groups.push({
            session_id: sessionId,
            telegram_id: entity.id.toString(),
            title: entity.title,
            username: entity.username || null,
            members_count: entity.participantsCount || 0,
            is_active: true
          });
        }
      }

      // Bulk insert
      if (groups.length > 0) {
        await Group.bulkCreate(groups, {
          updateOnDuplicate: ['title', 'username', 'members_count', 'updated_at']
        });
      }

      // Session guruhlar sonini yangilash
      await Session.update(
        { groups_count: groups.length },
        { where: { id: sessionId } }
      );

      logger.info(`${groups.length} ta guruh yuklandi (Session: ${sessionId})`);
      return groups;
    } catch (error) {
      logger.error('Guruhlarni yuklashda xatolik:', error);
      throw error;
    }
  }

  /**
   * Xabarlarni avtomatik o'qish
   */
  async startMessageReader(sessionId, client) {
    try {
      // Yangi xabarlarni tinglash
      client.addEventHandler(async (update) => {
        if (update instanceof Api.UpdateNewMessage ||
            update instanceof Api.UpdateNewChannelMessage) {

          const message = update.message;

          // Faqat guruh/kanallardan kelgan xabarlar
          if (message.peerId && (message.peerId.channelId || message.peerId.chatId)) {
            await this.markAsRead(client, message, sessionId);
          }
        }
      });

      // Har 30 sekundda barcha o'qilmagan xabarlarni tekshirish
      setInterval(async () => {
        await this.readAllUnreadMessages(client, sessionId);
      }, 30000);

      logger.info(`Message reader boshlandi (Session: ${sessionId})`);
    } catch (error) {
      logger.error('Message reader boshlashda xatolik:', error);
    }
  }

  /**
   * Xabarni o'qilgan qilish
   */
  async markAsRead(client, message, sessionId) {
    try {
      const peerId = message.peerId.channelId || message.peerId.chatId;

      await client.invoke(
        new Api.messages.ReadHistory({
          peer: peerId,
          maxId: message.id
        })
      );

      // Statistikani yangilash
      await this.updateStatistics(sessionId, peerId);

      this.emit('messageRead', {
        sessionId,
        peerId,
        messageId: message.id
      });
    } catch (error) {
      logger.error('Xabarni o\'qishda xatolik:', error);
    }
  }

  /**
   * Barcha o'qilmagan xabarlarni o'qish
   */
  async readAllUnreadMessages(client, sessionId) {
    try {
      const dialogs = await client.getDialogs({
        limit: 100
      });

      let totalRead = 0;

      for (const dialog of dialogs) {
        if ((dialog.isGroup || dialog.isChannel) && dialog.unreadCount > 0) {
          await client.invoke(
            new Api.messages.ReadHistory({
              peer: dialog.inputEntity,
              maxId: 0
            })
          );

          totalRead += dialog.unreadCount;

          // Guruh statistikasini yangilash
          await Group.update(
            {
              last_message_read: new Date(),
              messages_read_count: dialog.unreadCount
            },
            {
              where: {
                session_id: sessionId,
                telegram_id: dialog.entity.id.toString()
              }
            }
          );
        }
      }

      if (totalRead > 0) {
        logger.info(`${totalRead} ta xabar o'qildi (Session: ${sessionId})`);

        // Umumiy statistikani yangilash
        await Session.update(
          {
            messages_read_today: totalRead,
            last_activity: new Date()
          },
          { where: { id: sessionId } }
        );
      }
    } catch (error) {
      logger.error('Barcha xabarlarni o\'qishda xatolik:', error);
    }
  }

  /**
   * Statistikani yangilash
   */
  async updateStatistics(sessionId, peerId) {
    try {
      const session = await Session.findByPk(sessionId);
      const today = new Date().toISOString().split('T')[0];

      const [stats, created] = await Statistics.findOrCreate({
        where: {
          user_id: session.user_id,
          date: today
        },
        defaults: {
          messages_read: 1,
          groups_active: 1
        }
      });

      if (!created) {
        await stats.increment('messages_read');
      }

      // Session statistikasini yangilash
      await session.increment('messages_read_today');
    } catch (error) {
      logger.error('Statistika yangilashda xatolik:', error);
    }
  }

  /**
   * Sessionni to'xtatish
   */
  async stopSession(sessionId) {
    try {
      const sessionData = this.activeSessions.get(sessionId);

      if (sessionData) {
        await sessionData.client.disconnect();
        this.activeSessions.delete(sessionId);
      }

      await Session.update(
        { is_active: false },
        { where: { id: sessionId } }
      );

      logger.info(`Session to'xtatildi: ${sessionId}`);
    } catch (error) {
      logger.error('Session to\'xtatishda xatolik:', error);
    }
  }

  /**
   * Barcha active sessionlarni qayta boshlash (server restart)
   */
  async restoreAllSessions() {
    try {
      const activeSessions = await Session.findAll({
        where: { is_active: true }
      });

      for (const session of activeSessions) {
        try {
          await this.reconnectSession(session.id);
          logger.info(`Session qayta ulandi: ${session.id}`);
        } catch (error) {
          logger.error(`Session ${session.id} qayta ulanmadi:`, error);
        }
      }
    } catch (error) {
      logger.error('Sessionlarni qayta tiklashda xatolik:', error);
    }
  }
}

module.exports = new SessionManager();