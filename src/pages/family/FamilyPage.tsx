import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import InviteModal from '../../components/family/InviteModal'

interface FamilyGroup {
  id: string
  name: string
  owner_id: string
  created_at: string
}

interface FamilyMember {
  user_id: string
  role: string
  joined_at: string
  profiles: { email: string; full_name: string | null }
}

export default function FamilyPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const [groups, setGroups] = useState<FamilyGroup[]>([])
  const [selectedGroup, setSelectedGroup] = useState<FamilyGroup | null>(null)
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [creating, setCreating] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchGroups()
  }, [])

  useEffect(() => {
    if (selectedGroup) fetchMembers(selectedGroup.id)
  }, [selectedGroup])

  const fetchGroups = async () => {
    setLoading(true)
    const { data } = await supabase.from('family_groups').select('*').order('created_at')
    setGroups((data as FamilyGroup[]) ?? [])
    setLoading(false)
  }

  const fetchMembers = async (groupId: string) => {
    const { data } = await supabase
      .from('family_members')
      .select('user_id, role, joined_at, profiles(email, full_name)')
      .eq('family_group_id', groupId)
    setMembers((data as unknown as FamilyMember[]) ?? [])
  }

  const createGroup = async () => {
    if (!newGroupName.trim() || !user) return
    setCreating(true)
    const { data, error } = await supabase
      .from('family_groups')
      .insert({ name: newGroupName.trim(), owner_id: user.id })
      .select()
      .single()

    if (!error && data) {
      const group = data as FamilyGroup
      // Add owner as member
      await supabase.from('family_members').insert({
        family_group_id: group.id,
        user_id: user.id,
        role: 'owner',
      })
      setGroups(prev => [...prev, group])
      setSelectedGroup(group)
      setNewGroupName('')
    }
    setCreating(false)
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">FamilyBudget</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">{user?.email}</span>
          <button
            onClick={handleSignOut}
            className="text-sm text-red-500 hover:text-red-700"
          >
            로그아웃
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left: Group list + Create */}
          <div className="md:col-span-1 space-y-4">
            <h2 className="text-lg font-semibold text-gray-800">가족 그룹</h2>

            {/* Create group */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-2">
              <input
                type="text"
                value={newGroupName}
                onChange={e => setNewGroupName(e.target.value)}
                placeholder="새 그룹 이름"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                onKeyDown={e => e.key === 'Enter' && createGroup()}
              />
              <button
                onClick={createGroup}
                disabled={creating || !newGroupName.trim()}
                className="w-full py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {creating ? '생성 중...' : '그룹 만들기'}
              </button>
            </div>

            {/* Group list */}
            {loading ? (
              <p className="text-sm text-gray-400">불러오는 중...</p>
            ) : groups.length === 0 ? (
              <p className="text-sm text-gray-400">그룹이 없습니다.</p>
            ) : (
              <ul className="space-y-1">
                {groups.map(g => (
                  <li key={g.id}>
                    <button
                      onClick={() => setSelectedGroup(g)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        selectedGroup?.id === g.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {g.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Right: Members */}
          <div className="md:col-span-2">
            {selectedGroup ? (
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-800">{selectedGroup.name}</h2>
                  {selectedGroup.owner_id === user?.id && (
                    <button
                      onClick={() => setShowInviteModal(true)}
                      className="px-4 py-1.5 text-sm bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors"
                    >
                      멤버 초대
                    </button>
                  )}
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-400 border-b border-gray-100">
                      <th className="pb-2">이메일</th>
                      <th className="pb-2">역할</th>
                      <th className="pb-2">합류일</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map(m => (
                      <tr key={m.user_id} className="border-b border-gray-50">
                        <td className="py-2 text-gray-700">
                          {m.profiles?.email}
                          {m.user_id === user?.id && (
                            <span className="ml-1 text-xs text-gray-400">(나)</span>
                          )}
                        </td>
                        <td className="py-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                              m.role === 'owner'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {m.role === 'owner' ? '관리자' : '멤버'}
                          </span>
                        </td>
                        <td className="py-2 text-gray-400">
                          {new Date(m.joined_at).toLocaleDateString('ko-KR')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex items-center justify-center h-48 bg-white rounded-xl border border-dashed border-gray-300">
                <p className="text-gray-400 text-sm">왼쪽에서 그룹을 선택해주세요.</p>
              </div>
            )}
          </div>
        </div>
      </main>

      {showInviteModal && selectedGroup && (
        <InviteModal
          familyGroupId={selectedGroup.id}
          onClose={() => setShowInviteModal(false)}
        />
      )}
    </div>
  )
}
