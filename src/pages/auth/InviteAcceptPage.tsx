import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../../components/auth/AuthLayout'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'

type InviteStatus = 'loading' | 'valid' | 'invalid' | 'joining' | 'done' | 'error'

interface Invitation {
  id: string
  family_group_id: string
  email: string
  expires_at: string
  status: string
  family_groups: { name: string }
}

export default function InviteAcceptPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [status, setStatus] = useState<InviteStatus>('loading')
  const [invite, setInvite] = useState<Invitation | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Validate the token
  useEffect(() => {
    if (!token) {
      setStatus('invalid')
      return
    }
    const validate = async () => {
      const { data, error } = await supabase
        .from('invitations')
        .select('id, family_group_id, email, expires_at, status, family_groups(name)')
        .eq('token', token)
        .single()

      if (error || !data) {
        setStatus('invalid')
        return
      }
      const inv = data as unknown as Invitation
      if (inv.status !== 'pending' || new Date(inv.expires_at) < new Date()) {
        setStatus('invalid')
        return
      }
      setInvite(inv)
      setStatus('valid')
    }
    validate()
  }, [token])

  const acceptInvite = async () => {
    if (!invite || !user) return
    setStatus('joining')
    const { error: memberError } = await supabase.from('family_members').insert({
      family_group_id: invite.family_group_id,
      user_id: user.id,
      role: 'member',
    })
    if (memberError) {
      setErrorMsg(memberError.message)
      setStatus('error')
      return
    }
    await supabase
      .from('invitations')
      .update({ status: 'accepted' })
      .eq('id', invite.id)

    setStatus('done')
  }

  if (status === 'loading' || authLoading) {
    return (
      <AuthLayout title="초대 확인 중...">
        <p className="text-center text-gray-500">잠시만 기다려 주세요...</p>
      </AuthLayout>
    )
  }

  if (status === 'invalid') {
    return (
      <AuthLayout title="유효하지 않은 초대">
        <p className="text-center text-gray-600">
          초대 링크가 만료되었거나 이미 사용되었습니다.
        </p>
        <button
          onClick={() => navigate('/')}
          className="mt-6 w-full py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          홈으로
        </button>
      </AuthLayout>
    )
  }

  if (status === 'done') {
    return (
      <AuthLayout title="가족 그룹 합류 완료!">
        <p className="text-center text-gray-600">
          <strong>{invite?.family_groups.name}</strong> 그룹에 합류했습니다.
        </p>
        <button
          onClick={() => navigate('/family')}
          className="mt-6 w-full py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          가족 페이지로 이동
        </button>
      </AuthLayout>
    )
  }

  if (status === 'error') {
    return (
      <AuthLayout title="오류 발생">
        <p className="text-center text-red-600">{errorMsg}</p>
      </AuthLayout>
    )
  }

  // status === 'valid'
  if (!user) {
    return (
      <AuthLayout title={`"${invite?.family_groups.name}" 그룹 초대`}>
        <p className="text-gray-600 text-center mb-6">
          초대를 수락하려면 먼저 로그인하거나 회원가입 해주세요.
        </p>
        <div className="space-y-3">
          <button
            onClick={() => navigate(`/login?redirect=/invite?token=${token}`)}
            className="w-full py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
          >
            로그인
          </button>
          <button
            onClick={() => navigate(`/signup?redirect=/invite?token=${token}`)}
            className="w-full py-2.5 bg-white border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
          >
            회원가입
          </button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title={`"${invite?.family_groups.name}" 그룹 초대`}>
      <p className="text-gray-600 text-center mb-6">
        이 가족 그룹에 합류하시겠습니까?
      </p>
      <button
        onClick={acceptInvite}
        disabled={status === 'joining'}
        className="w-full py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
      >
        {status === 'joining' ? '처리 중...' : '합류하기'}
      </button>
    </AuthLayout>
  )
}
