import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../../components/auth/AuthLayout'
import { useAuth } from '../../contexts/AuthContext'

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth()

  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const { error } = await resetPassword(email)
    setLoading(false)
    if (error) {
      setError(error.message)
    } else {
      setSuccess(true)
    }
  }

  if (success) {
    return (
      <AuthLayout title="이메일을 확인해주세요">
        <p className="text-gray-600 text-center">
          <strong>{email}</strong>으로 비밀번호 재설정 링크를 보냈습니다.
        </p>
        <Link
          to="/login"
          className="mt-6 block text-center text-blue-600 hover:underline text-sm"
        >
          로그인으로 돌아가기
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="비밀번호 찾기">
      <p className="text-sm text-gray-500 mb-4 text-center">
        가입한 이메일을 입력하면 재설정 링크를 보내드립니다.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
          <input
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="you@example.com"
          />
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? '전송 중...' : '재설정 링크 전송'}
        </button>

        <p className="text-sm text-center text-gray-500">
          <Link to="/login" className="text-blue-600 hover:underline">로그인으로 돌아가기</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
