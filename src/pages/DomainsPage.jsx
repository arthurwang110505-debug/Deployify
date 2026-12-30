import React, { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../context/ToastContext'
import { createDomain, deleteDomain, getSites, verifyDomain } from '../lib/firebase'

const DNS_TARGET = import.meta.env.VITE_DOMAIN_CNAME_TARGET || 'cname.deployify.app'

function domainView(domain, site) {
  return {
    id: domain.id,
    name: domain.domain,
    type: 'custom',
    status: domain.status === 'active' ? 'active' : 'pending',
    ssl: Boolean(domain.ssl),
    siteId: site.id,
    siteName: site.name,
  }
}

export default function DomainsPage() {
  const { user } = useAuth()
  const { addToast } = useToast()
  const [sites, setSites] = useState([])
  const [domains, setDomains] = useState([])
  const [selectedSiteId, setSelectedSiteId] = useState('')
  const [connectDomain, setConnectDomain] = useState('')
  const [verifyingId, setVerifyingId] = useState(null)
  const [selectedDomain, setSelectedDomain] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768)

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const loadDomains = async () => {
    if (!user) return
    try {
      const data = await getSites(user.id)
      setSites(data)
      const customDomains = data.flatMap((site) => (site.domains || []).map((domain) => domainView(domain, site)))
      const defaultDomains = data.map((site) => ({
        id: `default-${site.id}`,
        name: `${site.slug}.deployify.app`,
        type: 'default',
        status: site.status === 'published' ? 'active' : 'pending',
        ssl: site.status === 'published',
        siteId: site.id,
        siteName: site.name,
        isDefault: true,
      }))
      setDomains([...customDomains, ...defaultDomains])
      setSelectedSiteId((current) => data.some((site) => site.id === current) ? current : data[0]?.id || '')
    } catch (error) {
      addToast(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadDomains() }, [user])

  const handleConnect = async (event) => {
    event.preventDefault()
    const domain = connectDomain.trim().toLowerCase()
    if (!domain || !selectedSiteId) return
    if (!sites.some((site) => site.id === selectedSiteId)) {
      addToast('Select a valid site first.', 'error')
      return
    }
    try {
      const created = await createDomain({ siteId: selectedSiteId, userId: user.id, domain })
      const site = sites.find((item) => item.id === selectedSiteId)
      setSelectedDomain(domainView(created, site))
      setConnectDomain('')
      addToast(`Domain ${domain} added. Configure DNS to verify it.`, 'success')
      await loadDomains()
    } catch (error) {
      addToast(`Error adding domain: ${error.message}`, 'error')
    }
  }

  const verifyDNS = async (domain) => {
    if (domain.isDefault) {
      addToast('The default Deployify URL is already active.', 'info')
      return
    }
    setVerifyingId(domain.id)
    try {
      const result = await verifyDomain(domain.id)
      addToast(result.message || 'DNS verification finished.', result.status === 'active' ? 'success' : 'info')
      await loadDomains()
      setSelectedDomain((current) => current?.id === domain.id
        ? { ...current, status: result.status === 'active' ? 'active' : 'pending' }
        : current)
    } catch (error) {
      addToast(error.message, 'error')
    } finally {
      setVerifyingId(null)
    }
  }

  const removeDomain = async (domain) => {
    if (domain.isDefault) {
      addToast('Default Deployify URLs cannot be removed.', 'info')
      return
    }
    if (!confirm(`Remove ${domain.name}?`)) return
    try {
      await deleteDomain(domain.id)
      setSelectedDomain(null)
      addToast('Domain removed.', 'info')
      await loadDomains()
    } catch (error) {
      addToast(error.message, 'error')
    }
  }

  return (
    <div className="fade-in" style={{ padding: isMobile ? '24px 20px' : '40px 48px', maxWidth: 1200, margin: '0 auto' }}>
      <Helmet><title>Infrastructure | Domains</title></Helmet>
      <div style={{ marginBottom: 40 }}>
        <h1 style={{ fontSize: 28, fontWeight: 900, marginBottom: 8, letterSpacing: '-0.03em' }}>Domains & DNS</h1>
        <p style={{ color: 'var(--text2)', fontSize: 14 }}>Manage the domains attached to your Firebase-backed sites.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.8fr 1.2fr', gap: 32, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="glass" style={{ borderRadius: 24, overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Domains</h3>
              <span style={{ fontSize: 11, background: 'var(--bg3)', padding: '2px 8px', borderRadius: 12 }}>{domains.length} Total</span>
            </div>
            {loading ? <p style={{ padding: 24, color: 'var(--text2)' }}>Loading domains...</p> : domains.length === 0 ? (
              <p style={{ padding: 24, color: 'var(--text2)' }}>Deploy a site to get a default domain.</p>
            ) : domains.map((domain, index) => (
              <div key={domain.id} onClick={() => setSelectedDomain(domain)} style={{
                padding: '20px 24px', cursor: 'pointer',
                borderBottom: index < domains.length - 1 ? '1px solid var(--border)' : 'none',
                background: selectedDomain?.id === domain.id ? 'var(--accent-dim2)' : 'transparent',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{domain.name}</span>
                    {domain.ssl && <span title="HTTPS available" style={{ fontSize: 12 }}>🔒</span>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, color: 'var(--text3)' }}>
                    <span style={{ color: domain.status === 'active' ? 'var(--accent)' : 'var(--yellow)', fontWeight: 700 }}>
                      {domain.status === 'active' ? '● Active' : '● Pending Verification'}
                    </span>
                    <span>•</span><span style={{ textTransform: 'uppercase' }}>{domain.type}</span>
                    <span>•</span><span>{domain.siteName}</span>
                  </div>
                </div>
                {verifyingId === domain.id ? <div className="spinner" style={{ width: 12, height: 12 }} /> : <span style={{ color: 'var(--text3)' }}>→</span>}
              </div>
            ))}
          </div>

          {selectedDomain && (
            <div className="glass fade-up" style={{ padding: 32, borderRadius: 24, border: '1px solid var(--accent-dim)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>DNS Configuration</h3>
                <button onClick={() => setSelectedDomain(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: 20 }}>×</button>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 24, lineHeight: 1.6 }}>
                Point <strong>{selectedDomain.name}</strong> to Deployify with this DNS record. SSL is enabled after the custom domain is configured in Firebase Hosting.
              </p>
              <div style={{ background: 'var(--bg)', padding: 16, borderRadius: 12, border: '1px solid var(--border)', marginBottom: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span style={{ fontSize: 11, color: 'var(--text3)' }}>TYPE</span><span style={{ fontSize: 12 }}>CNAME</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span style={{ fontSize: 11, color: 'var(--text3)' }}>NAME</span><span style={{ fontSize: 12, fontFamily: 'DM Mono' }}>@</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ fontSize: 11, color: 'var(--text3)' }}>VALUE</span><span style={{ fontSize: 12, color: 'var(--accent)', fontFamily: 'DM Mono' }}>{DNS_TARGET}</span></div>
              </div>
              {selectedDomain.isDefault ? (
                <p style={{ color: 'var(--accent)', fontSize: 13 }}>This is your default HTTPS site URL.</p>
              ) : selectedDomain.status === 'pending' ? (
                <button onClick={() => verifyDNS(selectedDomain)} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={verifyingId === selectedDomain.id}>
                  {verifyingId === selectedDomain.id ? 'Checking DNS...' : 'Refresh & Verify DNS'}
                </button>
              ) : (
                <div style={{ display: 'flex', gap: 12 }}>
                  <button onClick={() => verifyDNS(selectedDomain)} className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} disabled={verifyingId === selectedDomain.id}>Check DNS Again</button>
                  <button onClick={() => removeDomain(selectedDomain)} className="btn-secondary" style={{ flex: 1, justifyContent: 'center', color: 'var(--red)' }}>Remove Domain</button>
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="glass" style={{ padding: 28 }}>
            <div style={{ fontSize: 32, marginBottom: 16 }}>🔗</div>
            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Connect Domain</h3>
            <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 24, lineHeight: 1.5 }}>Attach an existing domain to one of your sites.</p>
            <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <select value={selectedSiteId} onChange={(event) => setSelectedSiteId(event.target.value)} style={{ padding: '12px 16px', borderRadius: 12, background: 'var(--bg2)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                <option value="" disabled>Select a site</option>
                {sites.map((site) => <option key={site.id} value={site.id}>{site.name} ({site.slug})</option>)}
              </select>
              <input type="text" value={connectDomain} onChange={(event) => setConnectDomain(event.target.value)} placeholder="e.g. my-app.com" style={{ padding: '12px 16px', borderRadius: 12, background: 'var(--bg2)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: 13 }} />
              <button type="submit" className="btn-primary" style={{ justifyContent: 'center' }} disabled={!connectDomain || !selectedSiteId}>Add Domain</button>
            </form>
          </div>
          <div className="glass" style={{ padding: 28 }}>
            <div style={{ fontSize: 32, marginBottom: 16 }}>🌍</div>
            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Need a domain?</h3>
            <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 24, lineHeight: 1.5 }}>Register through a domain provider, then contact us for help connecting it to Deployify.</p>
            <Link to="/contact" className="btn-secondary" style={{ display: 'flex', justifyContent: 'center' }}>Contact Support</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
