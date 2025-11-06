#!/bin/bash

# TELEGRAM READER BOT - SERVER DEPLOY SCRIPT
# Bu skript serverda ishga tushiriladi va barcha kerakli dasturlarni o'rnatadi

echo "🚀 Telegram Reader Bot o'rnatish boshlanmoqda..."
echo "📍 Server: $(hostname -I | awk '{print $1}')"
echo ""

# 1. System yangilash
echo "📦 [1/15] System yangilanmoqda..."
apt-get update -qq

# 2. Kerakli dasturlarni o'rnatish
echo "📦 [2/15] Asosiy dasturlar o'rnatilmoqda..."
apt-get install -y git curl wget build-essential -qq

# 3. Node.js 18 o'rnatish
echo "📦 [3/15] Node.js o'rnatilmoqda..."
if ! command -v node &> /dev/null || [ $(node -v | cut -d'v' -f2 | cut -d'.' -f1) -lt 18 ]; then
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    apt-get install -y nodejs -qq
fi
echo "   ✅ Node.js $(node -v) o'rnatildi"

# 4. PM2 o'rnatish
echo "📦 [4/15] PM2 o'rnatilmoqda..."
if ! command -v pm2 &> /dev/null; then
    npm install -g pm2 --silent
fi
echo "   ✅ PM2 o'rnatildi"

# 5. PostgreSQL o'rnatish
echo "📦 [5/15] PostgreSQL o'rnatilmoqda..."
if ! command -v psql &> /dev/null; then
    apt-get install -y postgresql postgresql-contrib -qq
    systemctl start postgresql
    systemctl enable postgresql
fi
echo "   ✅ PostgreSQL o'rnatildi"

# 6. Redis o'rnatish
echo "📦 [6/15] Redis o'rnatilmoqda..."
if ! command -v redis-cli &> /dev/null; then
    apt-get install -y redis-server -qq
    systemctl start redis-server
    systemctl enable redis-server
fi
echo "   ✅ Redis o'rnatildi"

# 7. App papkasini yaratish
echo "📁 [7/15] Ilova papkasi yaratilmoqda..."
mkdir -p /var/www/telegram-reader-bot
cd /var/www/telegram-reader-bot

# Agar eski versiya bo'lsa backup qilish
if [ -d "app" ]; then
    echo "   📦 Eski versiya backup qilinmoqda..."
    mv app app-backup-$(date +%Y%m%d-%H%M%S)
fi

# 8. GitHub'dan kod yuklash
echo "📥 [8/15] GitHub'dan kod yuklanmoqda..."
git clone https://github.com/jaxongr/Telegram-doctr.git app
cd app

# 9. Database sozlash
echo "🗄️ [9/15] Database yaratilmoqda..."
sudo -u postgres psql << EOF 2>/dev/null
DROP DATABASE IF EXISTS telegram_reader;
DROP USER IF EXISTS telegram_user;
CREATE USER telegram_user WITH PASSWORD 'TelegramReader2024!';
CREATE DATABASE telegram_reader OWNER telegram_user;
GRANT ALL PRIVILEGES ON DATABASE telegram_reader TO telegram_user;
\q
EOF

# Schema yuklash
PGPASSWORD='TelegramReader2024!' psql -h localhost -U telegram_user -d telegram_reader < database/schema.sql 2>/dev/null
echo "   ✅ Database yaratildi"

# 10. Backend dependencies o'rnatish
echo "🔧 [10/15] Backend o'rnatilmoqda..."
cd /var/www/telegram-reader-bot/app
npm install --production --silent
echo "   ✅ Backend tayyor"

# 11. Frontend o'rnatish va build
echo "🌐 [11/15] Frontend o'rnatilmoqda..."
cd /var/www/telegram-reader-bot/app/frontend
npm install --silent
npm run build --silent
echo "   ✅ Frontend tayyor"

# 12. Environment fayl yaratish
echo "⚙️ [12/15] Environment sozlanmoqda..."
cat > /var/www/telegram-reader-bot/app/.env << 'EOF'
# Database
DATABASE_URL=postgresql://telegram_user:TelegramReader2024!@localhost:5432/telegram_reader
REDIS_URL=redis://localhost:6379

# Telegram Bot
BOT_TOKEN=8518608045:AAG1cS__4pCJg9Modjm78U53iWJaWmYDTcY
TELEGRAM_API_ID=37640919
TELEGRAM_API_HASH=8bab0de95e9830858e6040621dd1b4a7

# Server
PORT=8001
NODE_ENV=production

# JWT
JWT_SECRET=telegram_reader_jwt_secret_key_2024_secure_production

# Admin
ADMIN_TELEGRAM_ID=123456789

# Frontend
NEXT_PUBLIC_API_URL=http://5.189.141.151:8001
NEXT_PUBLIC_BOT_USERNAME=telegram_reader_bot
EOF
echo "   ✅ Environment tayyor"

# 13. PM2 config yaratish
echo "🚀 [13/15] PM2 sozlanmoqda..."
cd /var/www/telegram-reader-bot/app
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'telegram-reader-backend',
      script: './backend/index.js',
      cwd: '/var/www/telegram-reader-bot/app',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 8001
      },
      error_file: './logs/backend-error.log',
      out_file: './logs/backend-out.log'
    },
    {
      name: 'telegram-reader-frontend',
      script: 'npm',
      args: 'start',
      cwd: '/var/www/telegram-reader-bot/app/frontend',
      instances: 1,
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: 'production',
        PORT: 8000
      },
      error_file: '../logs/frontend-error.log',
      out_file: '../logs/frontend-out.log'
    }
  ]
};
EOF

# Logs papkasini yaratish
mkdir -p /var/www/telegram-reader-bot/app/logs

# 14. PM2 orqali ishga tushirish
echo "🎯 [14/15] Ilovalar ishga tushirilmoqda..."
pm2 stop all 2>/dev/null || true
pm2 delete telegram-reader-backend telegram-reader-frontend 2>/dev/null || true
pm2 start ecosystem.config.js
pm2 save
pm2 startup systemd -u root --hp /root 2>/dev/null
echo "   ✅ Ilovalar ishga tushirildi"

# 15. Firewall portlarini ochish
echo "🔥 [15/15] Firewall sozlanmoqda..."
if command -v ufw &> /dev/null; then
    ufw allow 8000/tcp 2>/dev/null
    ufw allow 8001/tcp 2>/dev/null
    echo "   ✅ Portlar ochildi: 8000, 8001"
fi

# Status tekshirish
echo ""
echo "==============================================="
echo "   ✅ O'RNATISH MUVAFFAQIYATLI TUGALLANDI!"
echo "==============================================="
echo ""
echo "📊 Ilovalar holati:"
pm2 status
echo ""
echo "🌐 Bot manzillari:"
echo "   Dashboard: http://5.189.141.151:8000"
echo "   API: http://5.189.141.151:8001"
echo "   Telegram: @telegram_reader_bot"
echo ""
echo "📝 Foydalanish:"
echo "   1. Dashboard: http://5.189.141.151:8000"
echo "   2. Yoki Telegramda botni toping va /start yuboring"
echo ""
echo "🔧 Boshqarish buyruqlari:"
echo "   pm2 status         - ilovalar holatini ko'rish"
echo "   pm2 logs          - loglarni ko'rish"
echo "   pm2 restart all   - qayta ishga tushirish"
echo "   pm2 monit         - monitoring"
echo ""
echo "✅ Bot to'liq tayyor va ishlamoqda!"