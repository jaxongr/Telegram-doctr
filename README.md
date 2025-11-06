# Telegram Reader Bot

Telegram guruhlaridagi xabarlarni avtomatik o'qib turuvchi va telegram ilovasi qotib qolishining oldini oluvchi xizmat.

## Xususiyatlari

- ✅ 24/7 avtomatik xabar o'qish
- ✅ 250+ guruhni qo'llab-quvvatlash
- ✅ Real-time statistika va monitoring
- ✅ Obuna tizimi (kunlik/haftalik/oylik)
- ✅ Web dashboard
- ✅ Admin panel
- ✅ To'lov tizimi integratsiyasi

## Texnologiyalar

- **Backend**: Node.js, Express, GramJS
- **Bot**: Telegraf.js
- **Frontend**: Next.js 14, React, TailwindCSS
- **Database**: PostgreSQL, Redis
- **Real-time**: Socket.IO
- **Deployment**: Docker, Docker Compose

## O'rnatish

### Talablar

- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- Docker & Docker Compose (optional)

### Local o'rnatish

1. Reponi klonlash:
```bash
git clone https://github.com/yourusername/telegram-reader-bot.git
cd telegram-reader-bot
```

2. Environment o'zgaruvchilarni sozlash:
```bash
cp .env.example .env
# .env faylini tahrirlang va kerakli qiymatlarni kiriting
```

3. Kerakli paketlarni o'rnatish:
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

4. Database yaratish:
```bash
psql -U postgres -f database/schema.sql
```

5. Ilovani ishga tushirish:
```bash
# Backend (terminal 1)
cd backend
npm run dev

# Frontend (terminal 2)
cd frontend
npm run dev
```

### Docker orqali o'rnatish

1. Environment faylini sozlash:
```bash
cp .env.example .env
# .env faylini tahrirlang
```

2. Docker containerlarni ishga tushirish:
```bash
docker-compose up -d
```

3. Database migration:
```bash
docker-compose exec backend npm run migrate
```

## Sozlash

### Telegram Bot

1. [@BotFather](https://t.me/botfather) orqali yangi bot yarating
2. Bot tokenini `.env` faylidagi `BOT_TOKEN` ga kiriting

### Telegram API

1. [my.telegram.org](https://my.telegram.org) saytiga kiring
2. API ID va API Hash oling
3. `.env` fayliga kiriting:
   - `TELEGRAM_API_ID`
   - `TELEGRAM_API_HASH`

### Admin sozlamalari

1. Telegram ID'ingizni aniqlang ([@userinfobot](https://t.me/userinfobot) orqali)
2. `.env` faylidagi `ADMIN_TELEGRAM_ID` ga kiriting

## Foydalanish

### Bot orqali

1. Botni toping: @your_bot_username
2. `/start` buyrug'ini yuboring
3. Session ulash tugmasini bosing
4. Telefon raqamingizni kiriting
5. Telegramdan kelgan kodni kiriting
6. Tayyor! Bot avtomatik xabarlarni o'qiy boshlaydi

### Dashboard

1. Brauzerda `http://localhost:3000` ni oching
2. Telegram orqali login qiling
3. Dashboard'da statistika va sozlamalarni ko'ring

## API Documentation

### Authentication
```http
POST /api/auth/login
Content-Type: application/json

{
  "telegram_id": 123456789,
  "first_name": "John",
  "username": "johndoe"
}
```

### Sessions
```http
GET /api/sessions
Authorization: Bearer {token}

POST /api/sessions/create
Authorization: Bearer {token}
Content-Type: application/json

{
  "phoneNumber": "+998901234567"
}

POST /api/sessions/verify
Authorization: Bearer {token}
Content-Type: application/json

{
  "sessionId": "123",
  "code": "12345"
}
```

### Statistics
```http
GET /api/statistics?period=week
Authorization: Bearer {token}
```

## Deployment

### VPS ga o'rnatish

1. Server tayyorlash:
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install docker docker-compose git nginx certbot
```

2. SSL sertifikat olish:
```bash
sudo certbot certonly --standalone -d yourdomain.com
```

3. Loyihani deploy qilish:
```bash
git clone https://github.com/yourusername/telegram-reader-bot.git
cd telegram-reader-bot
docker-compose -f docker-compose.prod.yml up -d
```

## Xavfsizlik

- Session string'lar shifrlangan holda saqlanadi
- JWT authentication
- Rate limiting
- SQL injection himoyasi
- XSS himoyasi

## Contributing

1. Fork qiling
2. Feature branch yarating (`git checkout -b feature/AmazingFeature`)
3. Commit qiling (`git commit -m 'Add some AmazingFeature'`)
4. Push qiling (`git push origin feature/AmazingFeature`)
5. Pull Request oching

## License

MIT License - [LICENSE](LICENSE) faylini ko'ring

## Support

- Telegram: @support_username
- Email: support@example.com

## Eslatmalar

- Bot faqat qonuniy maqsadlarda foydalanilishi kerak
- Telegram ToS ga rioya qiling
- Session ma'lumotlarini hech kimga bermang