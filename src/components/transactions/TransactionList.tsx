import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { useEffect, useState } from 'react'

interface Transaction {
  id: string
  type: 'income' | 'expense'
  amount: number
  description: string | null
  date: string
  categories: { name: string; color: string | null } | null
}

interface TransactionListProps {
  year: number
  month: number
  refresh: number
  onDelete: () => void
}

const fmt = new Intl.NumberFormat('ko-KR')

function groupByDate(txs: Transaction[]) {
  const map = new Map<string, Transaction[]>()
  for (const tx of txs) {
    const list = map.get(tx.date) ?? []
    list.push(tx)
    map.set(tx.date, list)
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
}

export default function TransactionList({ year, month, refresh, onDelete }: TransactionListProps) {
  const { user } = useAuth()
  const [txs, setTxs] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    setLoading(true)
    const from = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = new Date(year, month, 0).getDate()
    const to = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

    supabase
      .from('transactions')
      .select('id, type, amount, description, date, categories(name, color)')
      .eq('user_id', user.id)
      .gte('date', from)
      .lte('date', to)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setTxs((data as unknown as Transaction[]) ?? [])
        setLoading(false)
      })
  }, [user, year, month, refresh])

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    await supabase.from('transactions').delete().eq('id', id)
    setTxs(prev => prev.filter(t => t.id !== id))
    setDeletingId(null)
    onDelete()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-gray-400 text-sm">
        불러오는 중...
      </div>
    )
  }

  if (txs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-400">
        <span className="text-4xl mb-3">📭</span>
        <p className="text-sm">이번 달 내역이 없습니다.</p>
      </div>
    )
  }

  const groups = groupByDate(txs)

  return (
    <div className="space-y-4">
      {groups.map(([date, items]) => {
        const d = new Date(date + 'T00:00:00')
        const dayLabel = d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })
        const dayIncome = items.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
        const dayExpense = items.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)

        return (
          <div key={date} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            {/* Date header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-100">
              <span className="text-sm font-medium text-gray-700">{dayLabel}</span>
              <div className="flex gap-3 text-xs">
                {dayIncome > 0 && (
                  <span className="text-emerald-600 font-medium">+{fmt.format(dayIncome)}</span>
                )}
                {dayExpense > 0 && (
                  <span className="text-red-500 font-medium">-{fmt.format(dayExpense)}</span>
                )}
              </div>
            </div>

            {/* Transactions */}
            <ul className="divide-y divide-gray-50">
              {items.map(tx => (
                <li key={tx.id} className="flex items-center gap-3 px-4 py-3 group">
                  {/* Category color dot */}
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: tx.categories?.color ?? (tx.type === 'income' ? '#10b981' : '#ef4444') }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">
                      {tx.categories?.name ?? (tx.type === 'income' ? '수입' : '지출')}
                    </p>
                    {tx.description && (
                      <p className="text-xs text-gray-400 truncate">{tx.description}</p>
                    )}
                  </div>
                  <span
                    className={`text-sm font-semibold flex-shrink-0 ${
                      tx.type === 'income' ? 'text-emerald-600' : 'text-red-500'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}{fmt.format(Number(tx.amount))}
                  </span>
                  <button
                    onClick={() => handleDelete(tx.id)}
                    disabled={deletingId === tx.id}
                    className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 transition-all text-xs px-1 disabled:opacity-30"
                    title="삭제"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
