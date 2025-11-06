'use client'

import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { format } from 'date-fns'

interface StatsOverviewProps {
  data: {
    summary: {
      totalSessions: number
      activeSessions: number
      totalGroups: number
      todayMessages: number
    }
    weekStats: any[]
    subscription: any
  }
}

export default function StatsOverview({ data }: StatsOverviewProps) {
  const { summary, weekStats, subscription } = data

  const stats = [
    {
      title: 'Faol Sessionlar',
      value: summary.activeSessions,
      total: summary.totalSessions,
      icon: '📱',
      color: 'bg-blue-500'
    },
    {
      title: 'Jami Guruhlar',
      value: summary.totalGroups,
      icon: '👥',
      color: 'bg-green-500'
    },
    {
      title: "Bugun o'qildi",
      value: summary.todayMessages.toLocaleString('uz-UZ'),
      icon: '📖',
      color: 'bg-purple-500'
    },
    {
      title: 'Obuna holati',
      value: subscription ? 'Faol' : 'Mavjud emas',
      icon: '💳',
      color: subscription ? 'bg-emerald-500' : 'bg-red-500'
    }
  ]

  const chartData = weekStats.map(stat => ({
    date: format(new Date(stat.date), 'dd.MM'),
    messages: stat.messages_read,
    groups: stat.groups_active
  }))

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <div key={index} className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-lg ${stat.color} bg-opacity-10`}>
                <span className="text-2xl">{stat.icon}</span>
              </div>
              {stat.total && (
                <span className="text-sm text-gray-500">
                  {stat.value}/{stat.total}
                </span>
              )}
            </div>
            <h3 className="text-gray-500 text-sm font-medium">{stat.title}</h3>
            <p className="text-2xl font-bold text-gray-800 mt-1">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Haftalik xabarlar</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="messages"
                stroke="#3B82F6"
                strokeWidth={2}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Faol guruhlar</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="groups" fill="#10B981" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Subscription Info */}
      {subscription && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Obuna ma'lumotlari</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-gray-500">Tarif</p>
              <p className="text-lg font-medium capitalize">{subscription.plan_type}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Tugash sanasi</p>
              <p className="text-lg font-medium">
                {format(new Date(subscription.end_date), 'dd.MM.yyyy')}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Avtomatik yangilash</p>
              <p className="text-lg font-medium">
                {subscription.auto_renew ? 'Faol' : "O'chirilgan"}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}