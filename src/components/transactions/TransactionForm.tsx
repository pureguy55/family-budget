import { useState, useEffect, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'

interface Category {
  id: string
  name: string
  type: 'income' | 'expense'
  color: string | null
}

interface TransactionFormProps {
  onAdded: () => void
}

export default function TransactionForm({ onAdded }: TransactionFormProps) {
  const { user } = useAuth()
  const [type, setType] = useState<'income' | 'expense'>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    supabase
      .from('categories')
      .select('id, name, type, color')
      .eq('user_id', user.id)
      .order('name')
      .then(({ data }) => setCategories((data as Category[]) ?? []))
  }, [user])

  const filtered = categories.filter(c => c.type === type)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    const parsed = parseFloat(amount.replace(/,/g, ''))
    if (isNaN(parsed) || parsed <= 0) {
      setError('금액을 올바르게 입력해주세요.')
      return
    }
    setError(null)
    setLoading(true)
    const { error: dbErr } = await supabase.from('transactions').insert({
      user_id: user.id,
      type,
      amount: parsed,
      category_id: categoryId || null,
      description: description || null,
      date,
    })
    setLoading(false)
    if (dbErr) {
      setError(dbErr.message)
      return
    }
    setAmount('')
    setDescription('')
    setCategoryId('')
    onAdded()
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6">
      <h2 className="text-base font-semibold text-gray-800 mb-4">내역 추가</h2>

      {/* Type toggle */}
      <div className="flex rounded-xl overflow-hidden border border-gray-200 mb-4">
        {(['expense', 'income'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => { setType(t); setCategoryId('') }}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${
              type === t
                ? t === 'expense'
                  ? 'bg-red-500 text-white'
                  : 'bg-emerald-500 text-white'
                : 'bg-white text-gray-500 hover:bg-gray-50'
            }`}
          >
            {t === 'expense' ? '지출' : '수입'}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Amount */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">금액 (원)</label>
          <input
            type="text"
            inputMode="decimal"
            required
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
          />
        </div>

        {/* Category */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">카테고리</label>
          <select
            value={categoryId}
            onChange={e => setCategoryId(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">선택 안 함</option>
            {filtered.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {filtered.length === 0 && (
            <p className="text-xs text-gray-400 mt-1">
              카테고리가 없습니다. Supabase에서 카테고리를 추가해주세요.
            </p>
          )}
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">메모</label>
          <input
            type="text"
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="내용 입력 (선택)"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Date */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">날짜</label>
          <input
            type="date"
            required
            value={date}
            onChange={e => setDate(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {error && (
          <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-2.5 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 ${
            type === 'expense'
              ? 'bg-red-500 hover:bg-red-600'
              : 'bg-emerald-500 hover:bg-emerald-600'
          }`}
        >
          {loading ? '저장 중...' : '저장'}
        </button>
      </form>
    </div>
  )
}
