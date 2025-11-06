const { Payment, Subscription, User } = require('../models');
const bot = require('../bot');
const logger = require('../utils/logger');

class PaymentService {
  /**
   * To'lovni tasdiqlash
   */
  async approvePayment(paymentId) {
    try {
      const payment = await Payment.findByPk(paymentId, {
        include: [User]
      });

      if (!payment) {
        throw new Error('To\'lov topilmadi');
      }

      // To'lovni yangilash
      await payment.update({
        status: 'completed',
        completed_at: new Date()
      });

      // Obuna yaratish
      const endDate = new Date();
      if (payment.amount <= 5000) {
        endDate.setDate(endDate.getDate() + 1); // Kunlik
      } else if (payment.amount <= 30000) {
        endDate.setDate(endDate.getDate() + 7); // Haftalik
      } else {
        endDate.setDate(endDate.getDate() + 30); // Oylik
      }

      const subscription = await Subscription.create({
        user_id: payment.user_id,
        plan_type: this.getPlanType(payment.amount),
        price: payment.amount,
        start_date: new Date(),
        end_date: endDate,
        is_active: true
      });

      // Userga xabar yuborish
      await bot.telegram.sendMessage(
        payment.User.telegram_id,
        `✅ To'lovingiz tasdiqlandi!\n\n` +
        `💳 Summa: ${payment.amount} so'm\n` +
        `📅 Obuna muddati: ${endDate.toLocaleDateString('uz-UZ')}\n\n` +
        `Xizmatimizdan foydalanganingiz uchun rahmat!`
      );

      logger.info(`Payment approved: ${paymentId}`);
      return subscription;

    } catch (error) {
      logger.error('Payment approve error:', error);
      throw error;
    }
  }

  /**
   * To'lovni rad etish
   */
  async rejectPayment(paymentId) {
    try {
      const payment = await Payment.findByPk(paymentId, {
        include: [User]
      });

      if (!payment) {
        throw new Error('To\'lov topilmadi');
      }

      await payment.update({
        status: 'rejected'
      });

      // Userga xabar yuborish
      await bot.telegram.sendMessage(
        payment.User.telegram_id,
        `❌ To'lovingiz rad etildi.\n\n` +
        `Iltimos, administrator bilan bog'laning:\n` +
        `@support_username`
      );

      logger.info(`Payment rejected: ${paymentId}`);

    } catch (error) {
      logger.error('Payment reject error:', error);
      throw error;
    }
  }

  /**
   * Obunani yangilash
   */
  async renewSubscription(subscriptionId) {
    try {
      const subscription = await Subscription.findByPk(subscriptionId);

      if (!subscription) {
        throw new Error('Obuna topilmadi');
      }

      const newEndDate = new Date(subscription.end_date);

      switch (subscription.plan_type) {
        case 'daily':
          newEndDate.setDate(newEndDate.getDate() + 1);
          break;
        case 'weekly':
          newEndDate.setDate(newEndDate.getDate() + 7);
          break;
        case 'monthly':
          newEndDate.setDate(newEndDate.getDate() + 30);
          break;
      }

      await subscription.update({
        end_date: newEndDate
      });

      logger.info(`Subscription renewed: ${subscriptionId}`);
      return subscription;

    } catch (error) {
      logger.error('Subscription renew error:', error);
      throw error;
    }
  }

  /**
   * Plan turini aniqlash
   */
  getPlanType(amount) {
    if (amount <= 5000) return 'daily';
    if (amount <= 30000) return 'weekly';
    return 'monthly';
  }

  /**
   * Muddati tugagan obunalarni tekshirish
   */
  async checkExpiredSubscriptions() {
    try {
      const expiredSubscriptions = await Subscription.findAll({
        where: {
          is_active: true,
          end_date: {
            [Op.lt]: new Date()
          }
        },
        include: [User]
      });

      for (const subscription of expiredSubscriptions) {
        await subscription.update({ is_active: false });

        // Userga xabar yuborish
        await bot.telegram.sendMessage(
          subscription.User.telegram_id,
          `⚠️ Obunangiz muddati tugadi!\n\n` +
          `Xizmatdan foydalanishni davom ettirish uchun obunani yangilang.\n` +
          `/start buyrug'ini yuboring`
        );

        logger.info(`Subscription expired: ${subscription.id}`);
      }

    } catch (error) {
      logger.error('Check expired subscriptions error:', error);
    }
  }

  /**
   * Eslatma yuborish (muddati tugashiga 1 kun qolgan)
   */
  async sendExpirationReminders() {
    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const expiringSubscriptions = await Subscription.findAll({
        where: {
          is_active: true,
          end_date: {
            [Op.gte]: tomorrow,
            [Op.lt]: new Date(tomorrow.getTime() + 24 * 60 * 60 * 1000)
          }
        },
        include: [User]
      });

      for (const subscription of expiringSubscriptions) {
        await bot.telegram.sendMessage(
          subscription.User.telegram_id,
          `⏰ Diqqat!\n\n` +
          `Obunangiz muddati ertaga (${subscription.end_date.toLocaleDateString('uz-UZ')}) tugaydi.\n\n` +
          `Xizmat uzilmasligi uchun obunani yangilang!`
        );

        logger.info(`Expiration reminder sent: ${subscription.id}`);
      }

    } catch (error) {
      logger.error('Send expiration reminders error:', error);
    }
  }
}

module.exports = new PaymentService();