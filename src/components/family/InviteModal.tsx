import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

interface InviteModalProps {
  familyGroupId: string
  onClose: () => void
}

export default function InviteModal({ familyGroupId, onClose }: InviteModalProps) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      setError('로그인이 필요합니다.')
      setLoading(false)
      return
    }

    const { error: fnError } = await supabase.functions.invoke('send-invite', {
      body: { family_group_id: familyGroupId, email },
    })

    setLoading(false)
    if (fnError) {
      setError(fnError.message)
    } else {
      setSuccess(true)
    }
  }

  if (success) {
    return (
      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
        <div className="bg-white rounded-2xl shadow-lg p-6 w-full max-w-sm text-center">
          <p className="text-gray-800 font-medium mb-2">초대 전송 완료!</p>
          <p className="text-sm text-gray-500 mb-6">
            <strong>{email}</strong>으로 초대 링크를 보냈습니다.
          </p>
          <button
            onClick={onClose}
            className="w-full py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
          >
            닫기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-lg p-6 w-full max-w-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">가족 초대</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              초대할 이메일
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="family@example.com"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {loading ? '전송 중...' : '초대 전송'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
