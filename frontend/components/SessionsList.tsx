'use client'

import { useState } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

interface SessionsListProps {
  sessions: any[]
  onRefresh: () => void
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

export default function SessionsList({ sessions, onRefresh }: SessionsListProps) {
  const [loading, setLoading] = useState<string | null>(null)

  const handleStopSession = async (sessionId: string) => {
    if (!confirm('Sessionni to\'xtatishni xohlaysizmi?')) return

    setLoading(sessionId)
    try {
      const token = localStorage.getItem('token')
      await axios.post(
        `${API_URL}/api/sessions/${sessionId}/stop`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      toast.success('Session to\'xtatildi')
      onRefresh()
    } catch (error) {
      console.error('Stop session error:', error)
      toast.error('Xatolik yuz berdi')
    } finally {
      setLoading(null)
    }
  }

  const handleRestartSession = async (sessionId: string) => {
    setLoading(sessionId)
    try {
      const token = localStorage.getItem('token')
      await axios.post(
        `${API_URL}/api/sessions/${sessionId}/restart`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      toast.success('Session qayta ishga tushirildi')
      onRefresh()
    } catch (error) {
      console.error('Restart session error:', error)
      toast.error('Xatolik yuz berdi')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-md">
      <div className="p-6 border-b">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-800">Sessionlar</h2>
          <button
            onClick={() => {
              // Yangi session qo'shish modal
              toast('Bu funksiya tez orada qo\'shiladi')
            }}
            className="btn-primary"
          >
            + Yangi session
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Telefon raqam
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Guruhlar
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Bugun o'qildi
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                So'nggi faollik
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Amallar
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {sessions.map((session) => (
              <tr key={session.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">
                    {session.phone_number}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span
                    className={`status-badge ${
                      session.is_active ? 'status-active' : 'status-inactive'
                    }`}
                  >
                    {session.is_active ? 'Faol' : 'To\'xtatilgan'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {session.groups_count}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {session.messages_read_today.toLocaleString('uz-UZ')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {format(new Date(session.last_activity), 'dd.MM.yyyy HH:mm')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  {session.is_active ? (
                    <button
                      onClick={() => handleStopSession(session.id)}
                      disabled={loading === session.id}
                      className="text-red-600 hover:text-red-900 disabled:opacity-50"
                    >
                      {loading === session.id ? 'To\'xtatilmoqda...' : 'To\'xtatish'}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleRestartSession(session.id)}
                      disabled={loading === session.id}
                      className="text-green-600 hover:text-green-900 disabled:opacity-50"
                    >
                      {loading === session.id ? 'Ishga tushirilmoqda...' : 'Qayta boshlash'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {sessions.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">Hech qanday session mavjud emas</p>
          </div>
        )}
      </div>
    </div>
  )
}