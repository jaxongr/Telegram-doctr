'use client'

import { useEffect } from 'react'
import Script from 'next/script'

interface LoginProps {
  onLogin: (data: any) => void
}

export default function Login({ onLogin }: LoginProps) {
  useEffect(() => {
    // Telegram Login Widget callback
    (window as any).onTelegramAuth = (user: any) => {
      onLogin({
        telegram_id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        username: user.username,
        photo_url: user.photo_url,
        auth_date: user.auth_date,
        hash: user.hash
      })
    }
  }, [onLogin])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600">
      <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Telegram Reader</h1>
          <p className="text-gray-600">
            Guruhlaridagi xabarlarni avtomatik o'qish xizmati
          </p>
        </div>

        <div className="space-y-4 mb-6">
          <div className="flex items-center space-x-3 text-gray-700">
            <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>24/7 avtomatik xabar o'qish</span>
          </div>
          <div className="flex items-center space-x-3 text-gray-700">
            <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>250+ guruhni qo'llab-quvvatlash</span>
          </div>
          <div className="flex items-center space-x-3 text-gray-700">
            <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>Telegram qotib qolishining oldini olish</span>
          </div>
          <div className="flex items-center space-x-3 text-gray-700">
            <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>Real-time statistika va monitoring</span>
          </div>
        </div>

        <div className="border-t pt-6">
          <p className="text-center text-sm text-gray-600 mb-4">
            Davom etish uchun Telegram orqali kiring
          </p>

          <div className="flex justify-center">
            {/* Telegram Login Widget */}
            <div id="telegram-login-widget"></div>
          </div>

          {/* Fallback button agar widget ishlamasa */}
          <button
            onClick={() => {
              // Test uchun mock login
              onLogin({
                telegram_id: 123456789,
                first_name: 'Test',
                last_name: 'User',
                username: 'testuser'
              })
            }}
            className="w-full mt-4 bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Test rejimda kirish
          </button>
        </div>

        <p className="text-center text-xs text-gray-500 mt-6">
          Kirish orqali siz bizning{' '}
          <a href="#" className="text-blue-600 hover:underline">
            foydalanish shartlari
          </a>{' '}
          va{' '}
          <a href="#" className="text-blue-600 hover:underline">
            maxfiylik siyosati
          </a>
          ga rozilik bildirasiz
        </p>
      </div>

      <Script
        src="https://telegram.org/js/telegram-widget.js?22"
        strategy="afterInteractive"
        onLoad={() => {
          // Telegram widget yuklangandan keyin
          const script = document.createElement('script')
          script.innerHTML = `
            TelegramLoginWidget.init(
              document.getElementById('telegram-login-widget'),
              {
                bot_id: '${process.env.NEXT_PUBLIC_BOT_USERNAME || 'your_bot'}',
                size: 'large',
                radius: 8,
                onAuth: onTelegramAuth
              }
            );
          `
          document.body.appendChild(script)
        }}
      />
    </div>
  )
}