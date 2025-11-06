const { Telegraf, Markup, session } = require('telegraf');
const { User, Session, Subscription, Payment, PricingPlan, Statistics, Group } = require('../models');
const sessionManager = require('../services/sessionManager');
const paymentService = require('../services/paymentService');
const logger = require('../utils/logger');

const bot = new Telegraf(process.env.BOT_TOKEN);

// Session middleware
bot.use(session());

// User middleware - har bir xabarda userni tekshirish
bot.use(async (ctx, next) => {
  try {
    const telegramUser = ctx.from;

    // Userni topish yoki yaratish
    const [user, created] = await User.findOrCreate({
      where: { telegram_id: telegramUser.id },
      defaults: {
        username: telegramUser.username,
        first_name: telegramUser.first_name,
        last_name: telegramUser.last_name
      }
    });

    ctx.state.user = user;
    ctx.state.isNewUser = created;

    // Admin tekshirish
    ctx.state.isAdmin = user.telegram_id.toString() === process.env.ADMIN_TELEGRAM_ID;

    await next();
  } catch (error) {
    logger.error('User middleware xatolik:', error);
    await next();
  }
});

// Start command
bot.command('start', async (ctx) => {
  const keyboard = ctx.state.user.phone_number
    ? Markup.keyboard([
        ['📊 Statistika', '💳 Obuna'],
        ['🔄 Session boshqarish', '📱 Dashboard'],
        ['📞 Yordam', '⚙️ Sozlamalar']
      ]).resize()
    : Markup.keyboard([
        ['📱 Session ulash'],
        ['💰 Narxlar', '📞 Yordam']
      ]).resize();

  await ctx.reply(
    `Assalomu alaykum, ${ctx.from.first_name}! 👋\n\n` +
    `Bu bot Telegram guruhlaridagi xabarlarni avtomatik o'qib turadi va telegramingiz qotib qolishining oldini oladi.\n\n` +
    `✅ 24/7 online\n` +
    `✅ 250+ guruhni qo'llab-quvvatlaydi\n` +
    `✅ Barcha xabarlar avtomatik o'qiladi\n\n` +
    (ctx.state.user.phone_number
      ? `📱 Sizning sessioningiz faol`
      : `🔗 Session ulash uchun tugmani bosing`),
    keyboard
  );
});

// Session ulash
bot.hears('📱 Session ulash', async (ctx) => {
  if (ctx.state.user.phone_number) {
    return ctx.reply('Sizda allaqachon faol session mavjud!');
  }

  await ctx.reply(
    '📱 Session ulash uchun telefon raqamingizni yuboring:\n\n' +
    'Namuna: +998901234567',
    Markup.keyboard([['❌ Bekor qilish']]).resize()
  );

  ctx.session = { waitingFor: 'phone_number' };
});

// Telefon raqamni qabul qilish
bot.on('text', async (ctx) => {
  if (!ctx.session?.waitingFor) return;

  if (ctx.session.waitingFor === 'phone_number') {
    const phoneNumber = ctx.message.text.replace(/\s/g, '');

    if (!/^\+\d{10,15}$/.test(phoneNumber)) {
      return ctx.reply('❌ Noto\'g\'ri format! +998901234567 ko\'rinishida yuboring');
    }

    try {
      const sessionData = await sessionManager.createSession(ctx.state.user.id, phoneNumber);

      ctx.session.sessionData = sessionData;
      ctx.session.phoneNumber = phoneNumber;
      ctx.session.waitingFor = 'code';

      await ctx.reply(
        '✅ Kod yuborildi!\n\n' +
        'Telegramdan kelgan 5 xonali kodni yuboring:',
        Markup.keyboard([['❌ Bekor qilish']]).resize()
      );
    } catch (error) {
      logger.error('Session yaratishda xatolik:', error);
      await ctx.reply('❌ Xatolik yuz berdi. Qaytadan urinib ko\'ring.');
      delete ctx.session.waitingFor;
    }
  }

  else if (ctx.session.waitingFor === 'code') {
    const code = ctx.message.text.replace(/\s/g, '');

    if (!/^\d{5}$/.test(code)) {
      return ctx.reply('❌ Noto\'g\'ri kod formati! 5 ta raqam kiriting');
    }

    try {
      const { client, phoneCodeHash, phoneNumber, userId } = ctx.session.sessionData;

      const session = await sessionManager.verifyCode(
        client,
        phoneNumber,
        code,
        phoneCodeHash,
        userId
      );

      // User phone_number yangilash
      await ctx.state.user.update({ phone_number: phoneNumber });

      delete ctx.session.waitingFor;
      delete ctx.session.sessionData;

      await ctx.reply(
        '✅ Session muvaffaqiyatli ulandi!\n\n' +
        '📊 Guruhlar yuklanmoqda...',
        Markup.keyboard([
          ['📊 Statistika', '💳 Obuna'],
          ['🔄 Session boshqarish', '📱 Dashboard'],
          ['📞 Yordam', '⚙️ Sozlamalar']
        ]).resize()
      );

      // Guruhlar sonini ko'rsatish
      setTimeout(async () => {
        const sessionInfo = await Session.findByPk(session.id);
        await ctx.reply(
          `✅ Session faol!\n\n` +
          `📱 Raqam: ${phoneNumber}\n` +
          `👥 Guruhlar: ${sessionInfo.groups_count} ta\n` +
          `📖 Barcha xabarlar avtomatik o'qiladi`
        );
      }, 5000);

    } catch (error) {
      logger.error('Kod tasdiqlashda xatolik:', error);
      await ctx.reply('❌ Kod noto\'g\'ri yoki muddati o\'tgan. Qaytadan urinib ko\'ring.');
      delete ctx.session.waitingFor;
    }
  }

  else if (ctx.session.waitingFor === 'payment_card') {
    // Karta ma'lumotlarini qabul qilish
    const cardDetails = ctx.message.text;

    // Bu yerda karta tekshiruvi bo'lishi kerak
    ctx.session.paymentDetails = { card: cardDetails };
    ctx.session.waitingFor = 'payment_confirm';

    await ctx.reply(
      `💳 To'lov ma'lumotlari:\n\n` +
      `Tarif: ${ctx.session.selectedPlan.name}\n` +
      `Narxi: ${ctx.session.selectedPlan.price} so'm\n\n` +
      `Tasdiqlaysizmi?`,
      Markup.inlineKeyboard([
        [Markup.button.callback('✅ Tasdiqlash', 'confirm_payment')],
        [Markup.button.callback('❌ Bekor qilish', 'cancel_payment')]
      ])
    );
  }
});

// Statistika
bot.hears('📊 Statistika', async (ctx) => {
  try {
    const sessions = await Session.findAll({
      where: { user_id: ctx.state.user.id, is_active: true },
      include: [{ model: Group }]
    });

    if (sessions.length === 0) {
      return ctx.reply('📊 Sizda faol session yo\'q');
    }

    const todayStats = await Statistics.findOne({
      where: {
        user_id: ctx.state.user.id,
        date: new Date().toISOString().split('T')[0]
      }
    });

    let statsText = '📊 **Statistika**\n\n';

    for (const session of sessions) {
      const activeGroups = session.Groups.filter(g => g.is_active).length;
      statsText += `📱 Session: ${session.phone_number}\n`;
      statsText += `👥 Guruhlar: ${activeGroups}/${session.groups_count}\n`;
      statsText += `📖 Bugun o'qildi: ${session.messages_read_today} ta xabar\n`;
      statsText += `🕐 So'nggi faollik: ${session.last_activity.toLocaleString('uz-UZ')}\n\n`;
    }

    if (todayStats) {
      statsText += `📈 **Bugungi umumiy:**\n`;
      statsText += `📖 O'qilgan xabarlar: ${todayStats.messages_read}\n`;
      statsText += `👥 Faol guruhlar: ${todayStats.groups_active}\n`;
    }

    await ctx.replyWithMarkdown(statsText);
  } catch (error) {
    logger.error('Statistika olishda xatolik:', error);
    await ctx.reply('❌ Xatolik yuz berdi');
  }
});

// Obuna
bot.hears('💳 Obuna', async (ctx) => {
  try {
    const subscription = await Subscription.findOne({
      where: {
        user_id: ctx.state.user.id,
        is_active: true
      }
    });

    if (subscription) {
      const daysLeft = Math.ceil((subscription.end_date - new Date()) / (1000 * 60 * 60 * 24));

      await ctx.reply(
        `💳 **Sizning obunangiz**\n\n` +
        `📦 Tarif: ${subscription.plan_type}\n` +
        `📅 Tugash sanasi: ${subscription.end_date.toLocaleDateString('uz-UZ')}\n` +
        `⏳ Qolgan kunlar: ${daysLeft} kun\n` +
        `🔄 Avtomatik yangilash: ${subscription.auto_renew ? 'Faol' : 'O\'chirilgan'}`,
        Markup.inlineKeyboard([
          [Markup.button.callback('🔄 Yangilash', 'renew_subscription')],
          [Markup.button.callback('❌ Bekor qilish', 'cancel_subscription')]
        ])
      );
    } else {
      await showPricingPlans(ctx);
    }
  } catch (error) {
    logger.error('Obuna ko\'rishda xatolik:', error);
    await ctx.reply('❌ Xatolik yuz berdi');
  }
});

// Narxlar
bot.hears('💰 Narxlar', showPricingPlans);

async function showPricingPlans(ctx) {
  try {
    const plans = await PricingPlan.findAll({
      where: { is_active: true },
      order: [['price', 'ASC']]
    });

    let message = '💰 **Tariflar**\n\n';
    const buttons = [];

    for (const plan of plans) {
      message += `📦 **${plan.name}**\n`;
      message += `💵 Narxi: ${plan.price.toLocaleString('uz-UZ')} so'm\n`;
      message += `📅 Muddat: ${plan.duration_days} kun\n`;
      message += `👥 Max guruhlar: ${plan.max_groups} ta\n`;
      message += `📱 Max sessionlar: ${plan.max_sessions} ta\n\n`;

      buttons.push([Markup.button.callback(
        `${plan.name} - ${plan.price} so'm`,
        `buy_plan_${plan.id}`
      )]);
    }

    await ctx.replyWithMarkdown(message, Markup.inlineKeyboard(buttons));
  } catch (error) {
    logger.error('Narxlarni ko\'rsatishda xatolik:', error);
    await ctx.reply('❌ Xatolik yuz berdi');
  }
}

// Tarif sotib olish
bot.action(/buy_plan_(\d+)/, async (ctx) => {
  const planId = ctx.match[1];

  try {
    const plan = await PricingPlan.findByPk(planId);

    if (!plan) {
      return ctx.answerCbQuery('❌ Tarif topilmadi');
    }

    ctx.session = ctx.session || {};
    ctx.session.selectedPlan = plan;
    ctx.session.waitingFor = 'payment_card';

    await ctx.answerCbQuery();
    await ctx.reply(
      `💳 To'lov qilish\n\n` +
      `Tarif: ${plan.name}\n` +
      `Narxi: ${plan.price.toLocaleString('uz-UZ')} so'm\n\n` +
      `Karta raqamingizni yuboring:\n` +
      `(Masalan: 8600 1234 5678 9012)`,
      Markup.keyboard([['❌ Bekor qilish']]).resize()
    );
  } catch (error) {
    logger.error('Tarif tanlashda xatolik:', error);
    await ctx.answerCbQuery('❌ Xatolik yuz berdi');
  }
});

// To'lovni tasdiqlash
bot.action('confirm_payment', async (ctx) => {
  try {
    const { selectedPlan, paymentDetails } = ctx.session;

    // To'lov yaratish
    const payment = await Payment.create({
      user_id: ctx.state.user.id,
      amount: selectedPlan.price,
      payment_method: 'card',
      status: 'pending',
      payment_details: paymentDetails
    });

    // Admin xabarnoma
    await bot.telegram.sendMessage(
      process.env.ADMIN_TELEGRAM_ID,
      `💳 Yangi to'lov!\n\n` +
      `User: ${ctx.from.first_name} (@${ctx.from.username})\n` +
      `Tarif: ${selectedPlan.name}\n` +
      `Summa: ${selectedPlan.price} so'm\n` +
      `ID: ${payment.id}\n\n` +
      `Tasdiqlash uchun: /approve_${payment.id}\n` +
      `Rad etish uchun: /reject_${payment.id}`
    );

    await ctx.answerCbQuery('✅ To\'lov so\'rovi yuborildi');
    await ctx.editMessageText(
      '✅ To\'lov so\'rovingiz qabul qilindi!\n\n' +
      'Admin tez orada tasdiqlab beradi.\n' +
      'To\'lov tasdiqlangandan so\'ng sizga xabar beriladi.'
    );

    delete ctx.session.waitingFor;
    delete ctx.session.selectedPlan;
    delete ctx.session.paymentDetails;
  } catch (error) {
    logger.error('To\'lov tasdiqlashda xatolik:', error);
    await ctx.answerCbQuery('❌ Xatolik yuz berdi');
  }
});

// Session boshqarish
bot.hears('🔄 Session boshqarish', async (ctx) => {
  const sessions = await Session.findAll({
    where: { user_id: ctx.state.user.id }
  });

  if (sessions.length === 0) {
    return ctx.reply('Sizda hech qanday session yo\'q');
  }

  const buttons = [];
  for (const session of sessions) {
    const status = session.is_active ? '🟢' : '🔴';
    buttons.push([
      Markup.button.callback(
        `${status} ${session.phone_number}`,
        `manage_session_${session.id}`
      )
    ]);
  }

  buttons.push([Markup.button.callback('➕ Yangi session qo\'shish', 'add_new_session')]);

  await ctx.reply('🔄 Sessionlaringiz:', Markup.inlineKeyboard(buttons));
});

// Admin commands
bot.command(/approve_(\d+)/, async (ctx) => {
  if (!ctx.state.isAdmin) return;

  const paymentId = ctx.match[1];
  await paymentService.approvePayment(paymentId);
  await ctx.reply('✅ To\'lov tasdiqlandi');
});

bot.command(/reject_(\d+)/, async (ctx) => {
  if (!ctx.state.isAdmin) return;

  const paymentId = ctx.match[1];
  await paymentService.rejectPayment(paymentId);
  await ctx.reply('❌ To\'lov rad etildi');
});

// Admin panel
bot.command('admin', async (ctx) => {
  if (!ctx.state.isAdmin) return;

  const totalUsers = await User.count();
  const activeSessions = await Session.count({ where: { is_active: true } });
  const todayPayments = await Payment.count({
    where: {
      created_at: {
        [Op.gte]: new Date().setHours(0, 0, 0, 0)
      }
    }
  });

  await ctx.reply(
    `👨‍💼 **Admin Panel**\n\n` +
    `👥 Jami foydalanuvchilar: ${totalUsers}\n` +
    `🟢 Faol sessionlar: ${activeSessions}\n` +
    `💰 Bugungi to'lovlar: ${todayPayments}\n`,
    Markup.inlineKeyboard([
      [Markup.button.callback('📊 Batafsil statistika', 'admin_stats')],
      [Markup.button.callback('💳 To\'lovlar', 'admin_payments')],
      [Markup.button.callback('👥 Foydalanuvchilar', 'admin_users')],
      [Markup.button.callback('📢 Xabar yuborish', 'admin_broadcast')]
    ])
  );
});

// Yordam
bot.hears('📞 Yordam', async (ctx) => {
  await ctx.reply(
    `📞 **Yordam markazi**\n\n` +
    `❓ Tez-tez beriladigan savollar:\n\n` +
    `**1. Bot qanday ishlaydi?**\n` +
    `Bot sizning Telegram sessioningiz orqali barcha guruhlardagi xabarlarni avtomatik o'qilgan qilib belgilaydi.\n\n` +
    `**2. Xavfsizmi?**\n` +
    `Ha, sizning ma'lumotlaringiz xavfsiz saqlanadi va faqat xabarlarni o'qish uchun ishlatiladi.\n\n` +
    `**3. Nechta guruhni qo'llab-quvvatlaydi?**\n` +
    `Tarifga qarab 300 dan 1000 tagacha guruhni qo'llab-quvvatlaydi.\n\n` +
    `📱 Aloqa: @support_username\n` +
    `📧 Email: support@example.com`
  );
});

// Error handler
bot.catch((err, ctx) => {
  logger.error(`Bot xatolik ${ctx.updateType}:`, err);
  ctx.reply('❌ Xatolik yuz berdi. Iltimos qaytadan urinib ko\'ring.');
});

module.exports = bot;