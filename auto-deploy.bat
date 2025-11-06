@echo off
echo ===============================================
echo   TELEGRAM READER BOT - AVTOMATIK O'RNATISH
echo ===============================================
echo.
echo Serverga ulanib, botni avtomatik o'rnataman...
echo Server: 5.189.141.151
echo.
echo MUHIM: Bu bot BOSHQA portlarda ishlaydi:
echo - Frontend: 8000 porti
echo - Backend: 8001 porti
echo - Boshqa loyixalarga TEGMAYDI!
echo.
echo O'rnatish boshlandi...
echo.

REM Windows uchun SSH ulanish va deploy
echo Deploy skripti yaratilmoqda...

REM Serverga SSH orqali ulanib deploy qilish
ssh root@5.189.141.151 "bash -s" < deploy_commands.sh

echo.
echo ===============================================
echo   O'RNATISH TUGALLANDI!
echo ===============================================
echo.
echo Bot manzillari:
echo - Dashboard: http://5.189.141.151:8000
echo - API: http://5.189.141.151:8001
echo - Telegram Bot: @telegram_reader_bot
echo.
echo Bot ishlashi uchun:
echo 1. Telegramda botni toping
echo 2. /start buyrug'ini yuboring
echo 3. Session ulang
echo.
pause