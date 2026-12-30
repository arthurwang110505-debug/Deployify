import React, { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../context/ToastContext'
import {
  acceptTeamInvitation,
  createTeam,
  deleteTeam,
  getTeams,
  inviteTeamMember,
  updateTeam,
} from '../lib/firebase'

export default function TeamsPage() {
  const { user } = useAuth()
  const { addToast } = useToast()
  const [teams, setTeams] = useState([])
  const [activeTeamId, setActiveTeamId] = useState(null)
  const [showNewTeam, setShowNewTeam] = useState(false)
  const [newTeamName, setNewTeamName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('Developer')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const isMobile = window.innerWidth <= 768

  const activeTeam = teams.find((team) => team.id === activeTeamId)
  const isOwner = activeTeam?.owner_id === user?.id
  const currentEmail = user?.email?.toLowerCase()
  const pendingInvitation = activeTeam?.members?.find((member) =>
    member.email?.toLowerCase() === currentEmail && member.status !== 'Active')

  const loadTeams = async () => {
    if (!user) return
    try {
      const data = await getTeams(user)
      setTeams(data)
      setActiveTeamId((current) => data.some((team) => team.id === current) ? current : data[0]?.id || null)
    } catch (error) {
      addToast(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadTeams() }, [user])

  const handleCreateTeam = async (event) => {
    event.preventDefault()
    if (!newTeamName.trim()) return
    setSubmitting(true)
    try {
      await createTeam({ userId: user.id, name: newTeamName.trim(), email: user.email })
      setNewTeamName('')
      setShowNewTeam(false)
      addToast(`Organization "${newTeamName.trim()}" created!`, 'success')
      await loadTeams()
    } catch (error) {
      addToast(error.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleInvite = async (event) => {
    event.preventDefault()
    if (!inviteEmail || !activeTeamId) return
    setSubmitting(true)
    try {
      await inviteTeamMember({ teamId: activeTeamId, email: inviteEmail, role: inviteRole })
      addToast(`Invitation sent to ${inviteEmail}`, 'success')
      setInviteEmail('')
      await loadTeams()
    } catch (error) {
      addToast(error.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAccept = async () => {
    if (!activeTeamId) return
    setSubmitting(true)
    try {
      await acceptTeamInvitation(activeTeamId)
      addToast(`You joined ${activeTeam.name}.`, 'success')
      await loadTeams()
    } catch (error) {
      addToast(error.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemoveMember = async (member) => {
    if (!isOwner || member.role === 'Owner') return
    if (!confirm(`Remove ${member.email} from ${activeTeam.name}?`)) return
    try {
      await updateTeam(activeTeam.id, {
        members: activeTeam.members.filter((item) => item.email !== member.email),
        member_emails: activeTeam.member_emails.filter((email) => email !== member.email.toLowerCase()),
      })
      addToast('Member removed.', 'info')
      await loadTeams()
    } catch (error) {
      addToast(error.message, 'error')
    }
  }

  const handleDeleteTeam = async () => {
    if (!isOwner || !confirm(`Delete ${activeTeam.name}? This cannot be undone.`)) return
    try {
      await deleteTeam(activeTeam.id)
      setActiveTeamId(null)
      addToast('Organization deleted.', 'info')
      await loadTeams()
    } catch (error) {
      addToast(error.message, 'error')
    }
  }

  return (
    <div className="fade-in" style={{ padding: isMobile ? '24px 20px' : '40px 48px', maxWidth: 1200, margin: '0 auto' }}>
      <Helmet><title>Collaboration | Teams</title></Helmet>
      <div style={{ marginBottom: 40, display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', gap: 20 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 4 }}>Organizations</h1>
          <p style={{ color: 'var(--text3)', fontSize: 14 }}>Manage your team environment and project access.</p>
        </div>
        <button onClick={() => { setShowNewTeam(true); setActiveTeamId(null) }} className="btn-primary" style={{ fontSize: 13 }}>+ New Team</button>
      </div>

      {loading ? <p style={{ color: 'var(--text2)' }}>Loading organizations...</p> : (showNewTeam || !activeTeam || teams.length === 0) ? (
        <div className="glass fade-up" style={{ padding: 60, textAlign: 'center', borderRadius: 24, border: '1px dashed var(--border2)' }}>
          <div style={{ fontSize: 48, marginBottom: 24 }}>🛡️</div>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>Launch your team</h2>
          <p style={{ color: 'var(--text2)', fontSize: 14, maxWidth: 420, margin: '0 auto 32px', lineHeight: 1.6 }}>
            Collaborate with developers, manage shared secrets, and scale your infrastructure together.
          </p>
          <form onSubmit={handleCreateTeam} style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 12, maxWidth: 400, margin: '0 auto' }}>
            <input type="text" value={newTeamName} onChange={(event) => setNewTeamName(event.target.value)} placeholder="Organization Name" style={{ flex: 1, padding: '12px 16px', borderRadius: 12, background: 'var(--bg2)', border: '1px solid var(--border)', color: 'var(--text)' }} />
            <button type="submit" className="btn-primary" disabled={!newTeamName.trim() || submitting}>Create</button>
          </form>
          {teams.length > 0 && <button onClick={() => { setShowNewTeam(false); setActiveTeamId(teams[0].id) }} style={{ marginTop: 24, background: 'none', border: 'none', color: 'var(--text3)' }}>Back to existing teams</button>}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '260px 1fr', gap: 32 }}>
          <div style={{ display: 'flex', flexDirection: isMobile ? 'row' : 'column', gap: 8, overflowX: isMobile ? 'auto' : 'visible' }}>
            {teams.map((team) => (
              <button key={team.id} onClick={() => setActiveTeamId(team.id)} style={{
                textAlign: 'left', padding: '12px 16px', borderRadius: 12, fontSize: 14, fontWeight: 700,
                background: activeTeamId === team.id ? 'var(--accent-dim)' : 'transparent',
                color: activeTeamId === team.id ? 'var(--accent)' : 'var(--text2)', border: 'none', whiteSpace: 'nowrap',
              }}>{team.name}</button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
            {pendingInvitation && (
              <div className="glass" style={{ padding: 24, border: '1px solid var(--accent)' }}>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>Invitation to {activeTeam.name}</h3>
                <p style={{ color: 'var(--text2)', fontSize: 13, marginBottom: 16 }}>You were invited as {pendingInvitation.role}. Accept to become an active member.</p>
                <button onClick={handleAccept} className="btn-primary" disabled={submitting}>Accept Invitation</button>
              </div>
            )}

            {isOwner && (
              <div className="glass" style={{ padding: 32 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Invite Members</h3>
                <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 24 }}>Enter their email address to give them access to this organization.</p>
                <form onSubmit={handleInvite} style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 12 }}>
                  <input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="name@company.com" style={{ flex: 1, padding: '12px 16px', borderRadius: 12, background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }} />
                  <select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} style={{ padding: '12px 16px', borderRadius: 12, background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                    <option value="Admin">Admin</option><option value="Developer">Developer</option><option value="Viewer">Viewer</option>
                  </select>
                  <button type="submit" className="btn-secondary" disabled={!inviteEmail || submitting}>Send Invite</button>
                </form>
              </div>
            )}

            <div className="glass" style={{ borderRadius: 24, overflow: 'hidden' }}>
              <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--border)', background: 'var(--bg3)' }}>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase' }}>Member Directory</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {(activeTeam.members || []).map((member, index) => (
                  <div key={`${member.email}-${index}`} style={{ padding: '20px 32px', display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', gap: 16, borderBottom: index < activeTeam.members.length - 1 ? '1px solid var(--border)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div style={{ width: 44, height: 44, borderRadius: 14, background: 'linear-gradient(135deg, var(--accent), #3dffc0)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 900, color: '#000' }}>{member.email[0].toUpperCase()}</div>
                      <div><div style={{ fontSize: 14, fontWeight: 700 }}>{member.email}</div><div style={{ fontSize: 11, color: 'var(--text3)' }}>{member.status === 'Active' ? 'Active member' : 'Invitation pending'}</div></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                      <div style={{ textAlign: 'right' }}><div style={{ fontSize: 12, fontWeight: 700 }}>{member.role}</div><div style={{ fontSize: 11, color: member.status === 'Active' ? 'var(--accent)' : 'var(--yellow)' }}>{member.status}</div></div>
                      {isOwner && member.role !== 'Owner' && <button onClick={() => handleRemoveMember(member)} style={{ background: 'none', border: 'none', color: 'var(--red)', fontSize: 12 }}>Remove</button>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {isOwner && (
              <div style={{ marginTop: 20, padding: 32, borderRadius: 24, border: '1px solid var(--red)', background: 'rgba(255, 75, 75, 0.05)' }}>
                <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--red)', marginBottom: 8 }}>Danger Zone</h3>
                <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 20 }}>Deleting this organization will permanently remove its team data.</p>
                <button onClick={handleDeleteTeam} className="btn-secondary" style={{ color: 'var(--red)', borderColor: 'var(--red)' }}>Delete Organization</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
