import { useEffect, useState } from 'react'
import {
  PieChart, Pie, Cell, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'

interface SliceData {
  name: string
  value: number
  color: string
}

interface CategoryPieChartProps {
  year: number
  month: number
  refresh: number
}

const fmt = new Intl.NumberFormat('ko-KR')

const FALLBACK_COLORS = [
  '#6366f1', '#f43f5e', '#f59e0b', '#10b981',
  '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6',
]

// Custom tooltip shown on hover
function CustomTooltip({ active, payload }: { active?: boolean; payload?: { payload: SliceData; value: number }[] }) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-sm">
      <p className="font-semibold text-gray-800">{d.payload.name}</p>
      <p className="text-gray-500">{fmt.format(d.value)}원</p>
    </div>
  )
}

// Custom legend rendered below the chart
function CategoryLegend({ data, total }: { data: SliceData[]; total: number }) {
  return (
    <ul className="mt-4 space-y-2">
      {data.map(d => {
        const pct = total > 0 ? Math.round((d.value / total) * 100) : 0
        return (
          <li key={d.name} className="flex items-center gap-2 text-sm">
            <span
              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: d.color }}
            />
            <span className="flex-1 text-gray-700 truncate">{d.name}</span>
            <span className="text-gray-400 text-xs">{pct}%</span>
            <span className="font-medium text-gray-800 text-xs w-24 text-right">
              {fmt.format(d.value)}원
            </span>
          </li>
        )
      })}
    </ul>
  )
}

export default function CategoryPieChart({ year, month, refresh }: CategoryPieChartProps) {
  const { user } = useAuth()
  const [data, setData] = useState<SliceData[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'expense' | 'income'>('expense')

  useEffect(() => {
    if (!user) return
    setLoading(true)

    const from = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = new Date(year, month, 0).getDate()
    const to = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

    supabase
      .from('transactions')
      .select('amount, type, categories(name, color)')
      .eq('user_id', user.id)
      .eq('type', tab)
      .gte('date', from)
      .lte('date', to)
      .then(({ data: rows }) => {
        type Row = { amount: number; type: string; categories: { name: string; color: string | null } | null }
        const grouped = new Map<string, { value: number; color: string }>()

        ;(rows as unknown as Row[] ?? []).forEach((r, i) => {
          const name = r.categories?.name ?? '미분류'
          const color = r.categories?.color ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length]
          const prev = grouped.get(name)
          if (prev) {
            prev.value += Number(r.amount)
          } else {
            grouped.set(name, { value: Number(r.amount), color })
          }
        })

        const slices = [...grouped.entries()]
          .map(([name, { value, color }]) => ({ name, value, color }))
          .sort((a, b) => b.value - a.value)

        setData(slices)
        setLoading(false)
      })
  }, [user, year, month, refresh, tab])

  const total = data.reduce((s, d) => s + d.value, 0)
  const label = tab === 'expense' ? '지출' : '수입'

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6">
      {/* Header + tab */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-gray-800">카테고리별 {label}</h2>
        <div className="flex rounded-lg overflow-hidden border border-gray-200 text-xs">
          {(['expense', 'income'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1 font-medium transition-colors ${
                tab === t
                  ? t === 'expense' ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'
                  : 'bg-white text-gray-500 hover:bg-gray-50'
              }`}
            >
              {t === 'expense' ? '지출' : '수입'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
          불러오는 중...
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-gray-400">
          <span className="text-3xl mb-2">📊</span>
          <p className="text-sm">이번 달 {label} 내역이 없습니다.</p>
        </div>
      ) : (
        <>
          {/* Donut chart */}
          <div className="relative">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  {data.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend content={() => null} />
              </PieChart>
            </ResponsiveContainer>

            {/* Center label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <p className="text-xs text-gray-400">총 {label}</p>
              <p className="text-lg font-bold text-gray-800">{fmt.format(total)}</p>
              <p className="text-xs text-gray-400">원</p>
            </div>
          </div>

          {/* Legend list */}
          <CategoryLegend data={data} total={total} />
        </>
      )}
    </div>
  )
}
