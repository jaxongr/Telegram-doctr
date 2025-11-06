'use client'

import { useState, useEffect } from 'react'
import axios from 'axios'
import { io, Socket } from 'socket.io-client'
import {
  HomeIcon,
  ChartBarIcon,
  UserGroupIcon,
  CreditCardIcon,
  Cog6ToothIcon,
  ArrowRightOnRectangleIcon,
  BellIcon
} from '@heroicons/react/24/outline'
import StatsOverview from './StatsOverview'
import SessionsList from './SessionsList'
import GroupsList from './GroupsList'
import PaymentHistory from './PaymentHistory'
import Settings from './Settings'
import toast from 'react-hot-toast'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

interface DashboardData {
  sessions: any[]
  subscription: any
  todayStats: any
  weekStats: any[]
  summary: {
    totalSessions: number
    activeSessions: number
    totalGroups: number
    todayMessages: number
  }
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('overview')
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [socket, setSocket] = useState<Socket | null>(null)
  const [notifications, setNotifications] = useState<any[]>([])

  useEffect(() => {
    fetchDashboardData()
    connectSocket()

    return () => {
      if (socket) {
        socket.disconnect()
      }
    }
  }, [])

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await axios.get(`${API_URL}/api/dashboard`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      setDashboardData(response.data)
    } catch (error) {
      console.error('Dashboard data fetch error:', error)
      toast.error('Ma\'lumotlarni yuklashda xatolik')
    } finally {
      setLoading(false)
    }
  }

  const connectSocket = () => {
    const newSocket = io(API_URL, {
      transports: ['websocket']
    })

    newSocket.on('connect', () => {
      console.log('Socket connected')
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      newSocket.emit('join_room', user.id)
    })

    newSocket.on('message_read', (data) => {
      setNotifications(prev => [{
        id: Date.now(),
        type: 'message',
        text: `Xabar o'qildi: ${data.messageId}`,
        time: new Date()
      }, ...prev.slice(0, 9)])
    })

    newSocket.on('session_status', (data) => {
      toast(data.status === 'active'
        ? 'Session faollashtirildi'
        : 'Session to\'xtatildi',
        { icon: data.status === 'active' ? '✅' : '⚠️' }
      )
      fetchDashboardData()
    })

    setSocket(newSocket)
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    window.location.href = '/'
  }

  const navigation = [
    { name: 'Umumiy', icon: HomeIcon, id: 'overview' },
    { name: 'Sessionlar', icon: ChartBarIcon, id: 'sessions' },
    { name: 'Guruhlar', icon: UserGroupIcon, id: 'groups' },
    { name: 'To\'lovlar', icon: CreditCardIcon, id: 'payments' },
    { name: 'Sozlamalar', icon: Cog6ToothIcon, id: 'settings' }
  ]

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="w-64 bg-white shadow-lg">
        <div className="flex items-center justify-center h-20 border-b">
          <h1 className="text-xl font-bold text-gray-800">Telegram Reader</h1>
        </div>

        <nav className="mt-5">
          {navigation.map((item) => (
            <a
              key={item.id}
              href="#"
              onClick={(e) => {
                e.preventDefault()
                setActiveTab(item.id)
              }}
              className={`flex items-center px-6 py-3 text-gray-700 hover:bg-gray-100 transition-colors ${
                activeTab === item.id ? 'bg-gray-100 border-l-4 border-blue-600' : ''
              }`}
            >
              <item.icon className="h-5 w-5 mr-3" />
              {item.name}
            </a>
          ))}

          <button
            onClick={handleLogout}
            className="flex items-center px-6 py-3 text-red-600 hover:bg-red-50 transition-colors w-full mt-auto"
          >
            <ArrowRightOnRectangleIcon className="h-5 w-5 mr-3" />
            Chiqish
          </button>
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white shadow-sm">
          <div className="flex items-center justify-between px-6 py-4">
            <h2 className="text-2xl font-semibold text-gray-800">
              {navigation.find(n => n.id === activeTab)?.name}
            </h2>

            <div className="flex items-center space-x-4">
              {/* Notifications */}
              <div className="relative">
                <button className="p-2 text-gray-600 hover:text-gray-800">
                  <BellIcon className="h-6 w-6" />
                  {notifications.length > 0 && (
                    <span className="absolute top-0 right-0 h-2 w-2 bg-red-500 rounded-full"></span>
                  )}
                </button>
              </div>

              {/* User info */}
              <div className="flex items-center space-x-2">
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-700">
                    {JSON.parse(localStorage.getItem('user') || '{}').first_name}
                  </p>
                  <p className="text-xs text-gray-500">
                    @{JSON.parse(localStorage.getItem('user') || '{}').username}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold">
                  {JSON.parse(localStorage.getItem('user') || '{}').first_name?.[0]}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6">
          {activeTab === 'overview' && dashboardData && (
            <StatsOverview data={dashboardData} />
          )}
          {activeTab === 'sessions' && dashboardData && (
            <SessionsList sessions={dashboardData.sessions} onRefresh={fetchDashboardData} />
          )}
          {activeTab === 'groups' && (
            <GroupsList />
          )}
          {activeTab === 'payments' && (
            <PaymentHistory />
          )}
          {activeTab === 'settings' && (
            <Settings />
          )}
        </main>
      </div>
    </div>
  )
}