import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import TransactionForm from '../../components/transactions/TransactionForm'
import TransactionList from '../../components/transactions/TransactionList'
import CategoryPieChart from '../../components/charts/CategoryPieChart'

const fmt = new Intl.NumberFormat('ko-KR')

interface Summary {
  income: number
  expense: number
}

export default function DashboardPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [summary, setSummary] = useState<Summary>({ income: 0, expense: 0 })
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (!user) return
    const from = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = new Date(year, month, 0).getDate()
    const to = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

    supabase
      .from('transactions')
      .select('type, amount')
      .eq('user_id', user.id)
      .gte('date', from)
      .lte('date', to)
      .then(({ data }) => {
        const rows = (data ?? []) as { type: string; amount: number }[]
        const income = rows.filter(r => r.type === 'income').reduce((s, r) => s + Number(r.amount), 0)
        const expense = rows.filter(r => r.type === 'expense').reduce((s, r) => s + Number(r.amount), 0)
        setSummary({ income, expense })
      })
  }, [user, year, month, refresh])

  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12) }
    else setMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1) }
    else setMonth(m => m + 1)
  }
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1

  const net = summary.income - summary.expense
  const expensePct = summary.income > 0
    ? Math.min(100, Math.round((summary.expense / summary.income) * 100))
    : summary.expense > 0 ? 100 : 0

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  const handleAdded = () => setRefresh(r => r + 1)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <span className="text-lg font-bold text-gray-900">FamilyBudget</span>
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/family')}
            className="text-sm text-gray-500 hover:text-gray-800"
          >
            가족 관리
          </button>
          <span className="text-xs text-gray-400 hidden sm:block">{user?.email}</span>
          <button onClick={handleSignOut} className="text-sm text-red-400 hover:text-red-600">
            로그아웃
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* Month navigation */}
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={prevMonth}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 text-gray-600 transition-colors"
          >
            ‹
          </button>
          <h2 className="text-xl font-bold text-gray-900 w-32 text-center">
            {year}년 {month}월
          </h2>
          <button
            onClick={nextMonth}
            disabled={isCurrentMonth}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 text-gray-600 transition-colors disabled:opacity-30"
          >
            ›
          </button>
        </div>

        {/* ── Summary section ── */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h3 className="text-sm font-semibold text-gray-500 mb-4">
            {year}년 {month}월 요약
          </h3>

          {/* Three stat cards */}
          <div className="grid grid-cols-3 gap-3 mb-5">
            {/* Income */}
            <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4">
              <div className="flex items-center gap-1.5 mb-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <p className="text-xs font-medium text-emerald-700">총 수입</p>
              </div>
              <p className="text-xl font-bold text-emerald-700 leading-none">
                {fmt.format(summary.income)}
              </p>
              <p className="text-xs text-emerald-500 mt-0.5">원</p>
            </div>

            {/* Expense */}
            <div className="rounded-xl bg-red-50 border border-red-100 p-4">
              <div className="flex items-center gap-1.5 mb-2">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                <p className="text-xs font-medium text-red-600">총 지출</p>
              </div>
              <p className="text-xl font-bold text-red-600 leading-none">
                {fmt.format(summary.expense)}
              </p>
              <p className="text-xs text-red-400 mt-0.5">원</p>
            </div>

            {/* Net */}
            <div
              className={`rounded-xl p-4 border ${
                net >= 0
                  ? 'bg-blue-50 border-blue-100'
                  : 'bg-orange-50 border-orange-100'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-2">
                <span className={`w-2 h-2 rounded-full ${net >= 0 ? 'bg-blue-500' : 'bg-orange-500'}`} />
                <p className={`text-xs font-medium ${net >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                  {net >= 0 ? '잔액' : '초과'}
                </p>
              </div>
              <p className={`text-xl font-bold leading-none ${net >= 0 ? 'text-blue-700' : 'text-orange-600'}`}>
                {net >= 0 ? '+' : ''}{fmt.format(net)}
              </p>
              <p className={`text-xs mt-0.5 ${net >= 0 ? 'text-blue-400' : 'text-orange-400'}`}>원</p>
            </div>
          </div>

          {/* Expense-rate progress bar */}
          {summary.income > 0 && (
            <div>
              <div className="flex justify-between text-xs text-gray-400 mb-1">
                <span>지출 비율</span>
                <span
                  className={`font-semibold ${
                    expensePct >= 90 ? 'text-red-500' : expensePct >= 70 ? 'text-orange-500' : 'text-gray-600'
                  }`}
                >
                  {expensePct}%
                </span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    expensePct >= 90 ? 'bg-red-500' : expensePct >= 70 ? 'bg-orange-400' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${expensePct}%` }}
                />
              </div>
              <p className="text-xs text-gray-400 mt-1">
                수입 대비 지출 — 남은 금액 {fmt.format(Math.max(0, summary.income - summary.expense))}원
              </p>
            </div>
          )}
        </div>

        {/* ── Pie chart + Form (side by side on large screens) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CategoryPieChart year={year} month={month} refresh={refresh} />
          <div className="lg:sticky lg:top-24 self-start">
            <TransactionForm onAdded={handleAdded} />
          </div>
        </div>

        {/* ── Transaction list ── */}
        <div>
          <h3 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wide">
            {month}월 내역
          </h3>
          <TransactionList
            year={year}
            month={month}
            refresh={refresh}
            onDelete={handleAdded}
          />
        </div>
      </main>
    </div>
  )
}
