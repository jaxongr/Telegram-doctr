#!/bin/bash

# Server deploy script - XAVFSIZ deployment
# Boshqa loyixalarga tegmaydi, alohida portlarda ishlaydi

SERVER_IP="5.189.141.151"
SERVER_USER="root"
APP_DIR="/var/www/telegram-reader-bot"
BACKEND_PORT=8001  # Boshqa port (3001 o'rniga)
FRONTEND_PORT=8000  # Boshqa port (3000 o'rniga)

echo "🚀 Telegram Reader Bot deployment boshlanmoqda..."
echo "📍 Server: $SERVER_IP"
echo "📁 Directory: $APP_DIR"
echo "🔧 Backend port: $BACKEND_PORT"
echo "🌐 Frontend port: $FRONTEND_PORT"

# SSH orqali serverga ulanib deploy qilish
ssh $SERVER_USER@$SERVER_IP << 'ENDSSH'

# 1. App directory yaratish
echo "📁 App directory yaratilmoqda..."
mkdir -p /var/www/telegram-reader-bot
cd /var/www/telegram-reader-bot

# 2. Eski versiyani backup qilish (agar mavjud bo'lsa)
if [ -d "telegram-reader-bot" ]; then
    echo "📦 Eski versiya backup qilinmoqda..."
    mv telegram-reader-bot telegram-reader-bot-backup-$(date +%Y%m%d-%H%M%S)
fi

# 3. GitHub'dan clone qilish
echo "📥 GitHub'dan kod yuklanmoqda..."
git clone https://github.com/jaxongr/Telegram-doctr.git telegram-reader-bot
cd telegram-reader-bot

# 4. Node.js va npm tekshirish
if ! command -v node &> /dev/null; then
    echo "📦 Node.js o'rnatilmoqda..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    apt-get install -y nodejs
fi

# 5. PM2 o'rnatish (agar yo'q bo'lsa)
if ! command -v pm2 &> /dev/null; then
    echo "📦 PM2 o'rnatilmoqda..."
    npm install -g pm2
fi

# 6. PostgreSQL tekshirish va o'rnatish
if ! command -v psql &> /dev/null; then
    echo "📦 PostgreSQL o'rnatilmoqda..."
    apt-get update
    apt-get install -y postgresql postgresql-contrib
    systemctl start postgresql
    systemctl enable postgresql
fi

# 7. Redis tekshirish va o'rnatish
if ! command -v redis-cli &> /dev/null; then
    echo "📦 Redis o'rnatilmoqda..."
    apt-get install -y redis-server
    systemctl start redis-server
    systemctl enable redis-server
fi

# 8. Database yaratish
echo "🗄️ Database sozlanmoqda..."
sudo -u postgres psql << EOF
CREATE USER telegram_user WITH PASSWORD 'TelegramReader2024!';
CREATE DATABASE telegram_reader OWNER telegram_user;
GRANT ALL PRIVILEGES ON DATABASE telegram_reader TO telegram_user;
EOF

# Database schema yuklash
sudo -u postgres psql -U telegram_user -d telegram_reader < database/schema.sql

# 9. Backend o'rnatish
echo "🔧 Backend o'rnatilmoqda..."
cd backend
npm install --production

# 10. Frontend o'rnatish
echo "🌐 Frontend o'rnatilmoqda..."
cd ../frontend
npm install
npm run build

# 11. Environment faylini yaratish
echo "⚙️ Environment sozlanmoqda..."
cat > /var/www/telegram-reader-bot/telegram-reader-bot/.env << 'EOF'
# Database
DATABASE_URL=postgresql://telegram_user:TelegramReader2024!@localhost:5432/telegram_reader
REDIS_URL=redis://localhost:6379

# Telegram Bot
BOT_TOKEN=8518608045:AAG1cS__4pCJg9Modjm78U53iWJaWmYDTcY
TELEGRAM_API_ID=37640919
TELEGRAM_API_HASH=8bab0de95e9830858e6040621dd1b4a7

# Server (BOSHQA PORTLAR)
PORT=8001
NODE_ENV=production

# JWT
JWT_SECRET=telegram_reader_jwt_secret_key_2024_secure_production

# Admin
ADMIN_TELEGRAM_ID=123456789

# Frontend
NEXT_PUBLIC_API_URL=http://5.189.141.151:8001
NEXT_PUBLIC_BOT_USERNAME=@telegram_reader_bot
EOF

# 12. PM2 ecosystem file yaratish
echo "🚀 PM2 config yaratilmoqda..."
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'telegram-reader-backend',
      script: 'backend/index.js',
      cwd: '/var/www/telegram-reader-bot/telegram-reader-bot',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 8001
      }
    },
    {
      name: 'telegram-reader-frontend',
      script: 'npm',
      args: 'start',
      cwd: '/var/www/telegram-reader-bot/telegram-reader-bot/frontend',
      instances: 1,
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: 'production',
        PORT: 8000
      }
    }
  ]
};
EOF

# 13. PM2 orqali ishga tushirish
echo "🎯 Ilovalar ishga tushirilmoqda..."
pm2 stop telegram-reader-backend telegram-reader-frontend 2>/dev/null || true
pm2 delete telegram-reader-backend telegram-reader-frontend 2>/dev/null || true
pm2 start ecosystem.config.js
pm2 save
pm2 startup systemd -u root --hp /root

# 14. Nginx sozlash (agar kerak bo'lsa)
if command -v nginx &> /dev/null; then
    echo "🌐 Nginx sozlanmoqda..."
    cat > /etc/nginx/sites-available/telegram-reader << 'EOF'
server {
    listen 8080;
    server_name 5.189.141.151;

    location / {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /api {
        proxy_pass http://localhost:8001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

    ln -sf /etc/nginx/sites-available/telegram-reader /etc/nginx/sites-enabled/
    nginx -t && systemctl reload nginx
fi

# 15. Status tekshirish
echo "✅ Deploy tugallandi!"
echo "📊 Ilovalar holati:"
pm2 status

echo ""
echo "🎉 Telegram Reader Bot muvaffaqiyatli deploy qilindi!"
echo "🌐 Frontend: http://5.189.141.151:8000"
echo "🔧 Backend API: http://5.189.141.151:8001"
echo "🤖 Telegram Bot: @telegram_reader_bot"
echo ""
echo "📝 Portlar:"
echo "   - Backend: 8001 (boshqa loyixalarga tegmaydi)"
echo "   - Frontend: 8000 (boshqa loyixalarga tegmaydi)"
echo "   - Database: 5432 (PostgreSQL standart)"
echo "   - Redis: 6379 (Redis standart)"
echo ""
echo "🔍 Monitoring:"
echo "   pm2 status - ilovalar holatini ko'rish"
echo "   pm2 logs - loglarni ko'rish"
echo "   pm2 monit - real-time monitoring"

ENDSSH

echo "✅ Deploy script tugallandi!"