import React from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useAuth } from '../hooks/useAuth'
import PublicLayout from '../components/PublicLayout'
import '../landing.css'

const steps = [
  {
    number: '01',
    icon: UploadIcon,
    title: 'Upload your files',
    text: 'Drop in a folder or a ZIP archive. Your project stays in the browser until you are ready to deploy.',
  },
  {
    number: '02',
    icon: RocketIcon,
    title: 'Deploy your project',
    text: 'Use the dashboard for a guided flow, or bring Deployify into your terminal with the CLI.',
  },
  {
    number: '03',
    icon: GlobeIcon,
    title: 'Share your site',
    text: 'Get your site onto the web and keep its deployment details close at hand.',
  },
]

const features = [
  {
    icon: LayoutIcon,
    title: 'A workspace that gets out of the way',
    text: 'Keep your sites, deployments, and settings together so you can pick up where you left off.',
    visual: 'sites',
    className: 'landing-feature-large',
  },
  {
    icon: TerminalIcon,
    title: 'CLI friendly',
    text: 'Prefer your terminal? Keep Deployify in your existing command-line workflow.',
    visual: 'terminal',
    className: 'landing-feature-medium',
  },
  {
    icon: HistoryIcon,
    title: 'Deployment history',
    text: 'Scan previous deploys and their statuses without digging through logs.',
    className: 'landing-feature-small',
  },
  {
    icon: FolderIcon,
    title: 'Projects, organized',
    text: 'Give every idea its own place in your dashboard.',
    className: 'landing-feature-small',
  },
  {
    icon: ShieldIcon,
    title: 'Settings in one place',
    text: 'Manage site details and domain settings from the same workspace.',
    className: 'landing-feature-small',
  },
]

export default function HomePage() {
  const { user, loading } = useAuth()

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <PublicLayout>
      <div className="landing-page">
        <Helmet>
          <title>Deployify — Static sites, ready to ship</title>
          <meta
            name="description"
            content="Upload a folder or ZIP, deploy from your dashboard or CLI, and keep your static sites organized in one place."
          />
          <meta property="og:title" content="Deployify — Static sites, ready to ship" />
          <meta
            property="og:description"
            content="A simpler home for your next static site. Upload, deploy, and share."
          />
          <meta property="og:type" content="website" />
        </Helmet>

        <section className="landing-hero">
          <div className="landing-hero-grid" aria-hidden="true" />
          <div className="landing-hero-glow" aria-hidden="true" />
          <div className="section-container landing-hero-inner">
            <div className="landing-hero-copy">
              <div className="landing-eyebrow">
                <span className="landing-eyebrow-dot" />
                Static site deployment, simplified
              </div>
              <h1>
                Your next site.
                <br />
                <span className="landing-gradient-text">Ready to ship.</span>
              </h1>
              <p className="landing-hero-description">
                Upload a folder or ZIP, deploy from your dashboard or CLI, and keep every project in one calm workspace.
              </p>
              <div className="landing-actions">
                <Link to="/auth" className="landing-button landing-button-primary">
                  Start deploying
                  <ArrowUpRightIcon size={17} />
                </Link>
                <a href="#how-it-works" className="landing-button landing-button-secondary">
                  See how it works
                  <span aria-hidden="true">↓</span>
                </a>
              </div>
              <div className="landing-hero-meta">
                <span><CheckIcon size={14} /> No terminal required</span>
                <span><CheckIcon size={14} /> Browser + CLI</span>
              </div>
            </div>

            <div className="landing-hero-visual">
              <div className="landing-visual-glow" aria-hidden="true" />
              <DeploymentPreview />
              <div className="landing-floating-card landing-floating-card-one" aria-hidden="true">
                <span className="landing-floating-icon"><CheckIcon size={15} /></span>
                <span><small>Deployment</small><strong>Ready to share</strong></span>
              </div>
              <div className="landing-floating-card landing-floating-card-two" aria-hidden="true">
                <span className="landing-floating-icon landing-floating-icon-blue"><GlobeIcon size={15} /></span>
                <span><small>Your project</small><strong>One clear workspace</strong></span>
              </div>
            </div>
          </div>
        </section>

        <div className="landing-proof">
          <div className="section-container landing-proof-inner">
            <span className="landing-proof-label">One workflow. Every static site.</span>
            <div className="landing-proof-items">
              <span>Folder upload</span>
              <span>ZIP upload</span>
              <span>CLI ready</span>
              <span>Project history</span>
            </div>
          </div>
        </div>

        <section className="landing-section" id="how-it-works">
          <div className="section-container">
            <div className="landing-section-heading landing-section-heading-center">
              <span className="landing-kicker">The workflow</span>
              <h2>Less setup. More shipping.</h2>
              <p>A simple path from your files to a shareable site.</p>
            </div>
            <div className="landing-steps-grid">
              {steps.map((step) => {
                const Icon = step.icon
                return (
                  <article className="landing-step-card" key={step.number}>
                    <div className="landing-step-topline">
                      <span className="landing-step-number">{step.number}</span>
                      <span className="landing-step-icon"><Icon size={20} /></span>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className="landing-section landing-section-alt" id="features">
          <div className="section-container">
            <div className="landing-section-heading">
              <span className="landing-kicker">The workspace</span>
              <h2>Everything you need. Nothing you don&apos;t.</h2>
              <p>A focused set of tools for taking static projects from idea to online.</p>
            </div>
            <div className="landing-features-grid">
              {features.map((feature) => {
                const Icon = feature.icon
                return (
                  <article className={`landing-feature-card ${feature.className}`} key={feature.title}>
                    <div className="landing-feature-icon"><Icon size={21} /></div>
                    <h3>{feature.title}</h3>
                    <p>{feature.text}</p>
                    {feature.visual === 'sites' && <MiniSitesPreview />}
                    {feature.visual === 'terminal' && (
                      <code className="landing-terminal-chip">npx deployify-cli-official deploy</code>
                    )}
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className="landing-section">
          <div className="section-container">
            <div className="landing-section-heading landing-section-heading-center">
              <span className="landing-kicker">Choose your pace</span>
              <h2>Two ways to deploy.</h2>
              <p>Click through a project or keep your workflow in the terminal.</p>
            </div>
            <div className="landing-ways-grid">
              <article className="landing-way-card">
                <span className="landing-way-label">For quick ships</span>
                <div className="landing-way-icon"><LayoutIcon size={23} /></div>
                <h3>Dashboard</h3>
                <p>Upload a folder or ZIP and deploy without leaving your browser.</p>
                <Link to="/auth" className="landing-text-link">Open your dashboard <ArrowUpRightIcon size={15} /></Link>
              </article>
              <article className="landing-way-card landing-way-card-dark">
                <span className="landing-way-label">For your terminal</span>
                <div className="landing-way-icon"><TerminalIcon size={23} /></div>
                <h3>CLI</h3>
                <p>Keep Deployify in your existing command-line workflow.</p>
                <code className="landing-way-code">deployify deploy</code>
                <Link to="/docs" className="landing-text-link">Read the CLI guide <ArrowUpRightIcon size={15} /></Link>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-cta-section">
          <div className="section-container">
            <div className="landing-cta">
              <div className="landing-cta-copy">
                <span className="landing-kicker">Ready when you are</span>
                <h2>Make your next static site feel effortless.</h2>
                <p>Start with your files. We&apos;ll help you get them online.</p>
              </div>
              <div className="landing-cta-actions">
                <Link to="/auth" className="landing-button landing-button-primary">
                  Get started <ArrowUpRightIcon size={17} />
                </Link>
                <Link to="/docs" className="landing-button landing-button-secondary">Read the docs</Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  )
}

function DeploymentPreview() {
  return (
    <div className="landing-mockup" role="group" aria-label="Illustrative Deployify deployment dashboard">
      <div className="landing-mockup-chrome">
        <div className="landing-window-dots" aria-hidden="true"><span /><span /><span /></div>
        <span className="landing-mockup-title">Deployify / New deployment</span>
        <span className="landing-mockup-preview-label">Preview</span>
      </div>
      <div className="landing-mockup-layout">
        <aside className="landing-mockup-sidebar" aria-hidden="true">
          <span className="landing-mockup-side-logo"><RocketIcon size={16} /></span>
          <span className="landing-mockup-side-icon landing-mockup-side-icon-active"><LayoutIcon size={16} /></span>
          <span className="landing-mockup-side-icon"><HistoryIcon size={16} /></span>
          <span className="landing-mockup-side-icon"><SettingsIcon size={16} /></span>
        </aside>
        <div className="landing-mockup-content">
          <div className="landing-mockup-heading">
            <div><span className="landing-mockup-kicker">NEW PROJECT</span><h3>Ship your static site</h3></div>
            <span className="landing-mockup-avatar">D</span>
          </div>
          <div className="landing-upload-card">
            <span className="landing-upload-icon"><UploadIcon size={20} /></span>
            <span className="landing-upload-copy"><strong>Drop your project here</strong><small>Folder or .zip archive</small></span>
            <span className="landing-upload-browse">Browse</span>
          </div>
          <div className="landing-file-row">
            <span className="landing-file-icon"><FileIcon size={15} /></span>
            <span>index.html</span>
            <span className="landing-file-status">Ready</span>
          </div>
          <div className="landing-deploy-status">
            <span><span className="landing-live-dot" /> Deploying project</span>
            <span className="landing-deploy-percent">72%</span>
          </div>
          <div className="landing-progress-track" aria-hidden="true"><span /></div>
          <div className="landing-mockup-footer">
            <span>Static assets</span>
            <span className="landing-live-link">Live URL <ArrowUpRightIcon size={13} /></span>
          </div>
        </div>
      </div>
    </div>
  )
}

function MiniSitesPreview() {
  return (
    <div className="landing-mini-sites" aria-hidden="true">
      <div className="landing-mini-site-row">
        <span className="landing-mini-site-icon"><GlobeIcon size={14} /></span>
        <span>your-site</span>
        <span className="landing-mini-status">Ready</span>
      </div>
      <div className="landing-mini-site-row">
        <span className="landing-mini-site-icon"><FolderIcon size={14} /></span>
        <span>portfolio</span>
        <span className="landing-mini-status landing-mini-status-muted">Draft</span>
      </div>
    </div>
  )
}

function ArrowUpRightIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7" /><path d="M7 7h10v10" /></svg>
}

function CheckIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
}

function UploadIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg>
}

function RocketIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09Z" /><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.87 12.87 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2Z" /><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" /><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" /></svg>
}

function GlobeIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
}

function LayoutIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
}

function TerminalIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></svg>
}

function HistoryIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></svg>
}

function FolderIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /></svg>
}

function ShieldIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></svg>
}

function SettingsIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></svg>
}

function FileIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h6" /></svg>
}
