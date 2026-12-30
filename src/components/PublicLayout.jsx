import React, { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import '../landing.css'

const productLinks = [
  { to: '/#features', label: 'Features' },
  { to: '/#how-it-works', label: 'How it works' },
  { to: '/docs', label: 'Docs' },
  { to: '/blog', label: 'Blog' },
]

export default function PublicLayout({ children }) {
  const { user } = useAuth()
  const { pathname, hash } = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    setMobileMenuOpen(false)
    if (!hash) {
      window.scrollTo(0, 0)
      return undefined
    }

    const timer = setTimeout(() => {
      const element = document.getElementById(hash.replace('#', ''))
      if (element) element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 100)
    return () => clearTimeout(timer)
  }, [pathname, hash])

  return (
    <div className="public-shell">
      <nav className="public-nav" aria-label="Main navigation">
        <div className="section-container public-nav-inner">
          <Link to="/" className="public-brand" aria-label="Deployify home">
            <img src="/logo.png" alt="" />
            <span>Deployify</span>
          </Link>

          <div className="public-nav-links">
            {productLinks.map((link) => (
              <Link to={link.to} className="public-nav-link" key={link.label}>{link.label}</Link>
            ))}
          </div>

          <div className="public-nav-actions">
            {user ? (
              <Link to="/dashboard" className="public-button public-button-primary">Dashboard</Link>
            ) : (
              <>
                <Link to="/auth" className="public-login-link">Log in</Link>
                <Link to="/auth" className="public-button public-button-primary">Get started</Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="public-menu-button"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              {mobileMenuOpen ? (
                <><path d="m6 6 12 12" /><path d="m18 6-12 12" /></>
              ) : (
                <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>
              )}
            </svg>
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="public-mobile-menu" id="public-mobile-menu">
            <div className="public-mobile-links">
              {productLinks.map((link) => (
                <Link to={link.to} className="public-mobile-link" key={link.label}>{link.label}</Link>
              ))}
            </div>
            <div className="public-mobile-actions">
              {user ? (
                <Link to="/dashboard" className="public-button public-button-primary">Open dashboard</Link>
              ) : (
                <>
                  <Link to="/auth" className="public-button public-button-secondary">Log in</Link>
                  <Link to="/auth" className="public-button public-button-primary">Get started</Link>
                </>
              )}
            </div>
          </div>
        )}
      </nav>

      <main className="public-main">{children}</main>

      <footer className="public-footer">
        <div className="section-container">
          <div className="public-footer-grid">
            <div className="public-footer-brand-column">
              <Link to="/" className="public-brand" aria-label="Deployify home">
                <img src="/logo.png" alt="" />
                <span>Deployify</span>
              </Link>
              <p>A simpler home for your static sites. Upload, deploy, and share.</p>
            </div>
            <FooterColumn title="Product" links={productLinks.slice(0, 3)} />
            <FooterColumn
              title="Resources"
              links={[
                { to: '/blog', label: 'Blog' },
                { to: '/privacy', label: 'Privacy' },
                { to: '/terms', label: 'Terms' },
              ]}
            />
            <div className="public-footer-column">
              <h2 className="public-footer-heading">Connect</h2>
              <div className="public-footer-links">
                <a href="https://github.com/arthurwang110505-debug/Deployify" target="_blank" rel="noreferrer">GitHub</a>
                <Link to="/contact">Contact</Link>
                <Link to="/about">About</Link>
              </div>
            </div>
          </div>
          <div className="public-footer-bottom">
            <span>© 2026 Deployify</span>
            <span>Static sites, simply deployed.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FooterColumn({ title, links }) {
  return (
    <div className="public-footer-column">
      <h2 className="public-footer-heading">{title}</h2>
      <div className="public-footer-links">
        {links.map((link) => <Link to={link.to} key={link.label}>{link.label}</Link>)}
      </div>
    </div>
  )
}
