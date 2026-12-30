import React from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useAuth } from '../hooks/useAuth'
import PublicLayout from '../components/PublicLayout'
import '../landing.css'

const steps = [
  {
    number: '01',
    title: 'Build your site',
    text: 'Run your build so you have a folder of static files, usually dist/, out/ or build/.',
  },
  {
    number: '02',
    title: 'Upload the folder or ZIP',
    text: 'Drop it into the dashboard, or run deployify deploy --dir=dist from your terminal.',
  },
  {
    number: '03',
    title: 'Share the link',
    text: 'Every deploy gets its own address. Promote one to production, or roll back to an earlier version.',
  },
]

const capabilities = [
  {
    title: 'Custom domains',
    text: 'Point a domain you own at Deployify. We check the DNS record and show exactly what is still missing.',
  },
  {
    title: 'Deploy history and rollback',
    text: 'Earlier deploys stay available. When a release goes wrong, switch back to a known-good one.',
  },
  {
    title: 'GitHub deploys',
    text: 'Connect a repository so pushes can trigger a deploy, without leaving the dashboard.',
  },
  {
    title: 'Teams',
    text: 'Invite collaborators to a team and manage its sites together, instead of sharing one login.',
  },
  {
    title: 'Page views',
    text: 'See how many views each site gets over time, with per-site analytics.',
  },
  {
    title: 'Site settings',
    text: 'Rename a site, change its slug, and manage its environment variables in one place.',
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
          <title>Deployify — Publish static sites from a folder or ZIP</title>
          <meta
            name="description"
            content="Deployify hosts the static files you build, gives each deploy its own address, and keeps history so you can roll back. Custom domains, teams, and GitHub deploys included."
          />
          <meta property="og:title" content="Deployify — Publish static sites from a folder or ZIP" />
          <meta
            property="og:description"
            content="Upload a built folder or ZIP, get a live URL, and roll back when you need to."
          />
          <meta property="og:type" content="website" />
        </Helmet>

        <section className="landing-hero">
          <div className="section-container landing-hero-inner">
            <div>
              <div className="landing-eyebrow">Static hosting for built sites</div>
              <h1>
                Publish a static site from a <em>folder</em> or a ZIP.
              </h1>
              <p className="landing-hero-description">
                Deployify hosts the files you build, gives each deploy its own address, and keeps the history
                so you can roll back. Add a custom domain or connect GitHub when you need them.
              </p>
              <div className="landing-actions">
                <Link to="/auth" className="landing-button landing-button-primary">Create an account</Link>
                <Link to="/docs" className="landing-button landing-button-secondary">Read the docs</Link>
              </div>
              <div className="landing-hero-meta">
                <span>Upload from the browser or the CLI</span>
                <span>Custom domains with DNS checks</span>
              </div>
            </div>

            <figure aria-label="Illustrative dashboard view">
              <div className="landing-panel">
                <div className="landing-panel-bar">
                  <strong>Sites</strong>
                  <span>3 sites</span>
                </div>
                <div className="landing-panel-row">
                  <span className="landing-panel-name">docs-handbook</span>
                  <span className="landing-panel-meta">
                    <span className="landing-status landing-status-live">live</span>
                    <span>deploy 4 min ago</span>
                  </span>
                  <span className="landing-panel-url">docs-handbook.deployify.app</span>
                </div>
                <div className="landing-panel-row">
                  <span className="landing-panel-name">launch-page</span>
                  <span className="landing-panel-meta">
                    <span className="landing-status landing-status-building">building</span>
                    <span>started just now</span>
                  </span>
                  <span className="landing-panel-url">launch-page.deployify.app</span>
                </div>
                <div className="landing-panel-row">
                  <span className="landing-panel-name">field-notes</span>
                  <span className="landing-panel-meta">
                    <span className="landing-status landing-status-rolled">rolled back</span>
                    <span>to deploy 11</span>
                  </span>
                  <span className="landing-panel-url">notes.example.com</span>
                </div>
                <div className="landing-panel-foot">3 deploys kept per site · rollback available</div>
              </div>
              <figcaption className="landing-figcaption">
                Illustrative dashboard view.
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="how-it-works">
          <div className="section-container">
            <div className="landing-section-heading">
              <div className="landing-kicker">How it works</div>
              <h2>Three steps from build output to a live link.</h2>
            </div>
            <div className="landing-steps">
              {steps.map((step) => (
                <div className="landing-step" key={step.number}>
                  <div className="landing-step-number">{step.number}</div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="landing-section-alt">
          <div className="section-container">
            <div className="landing-section-heading">
              <div className="landing-kicker">What you get</div>
              <h2>The parts you need after the first upload.</h2>
              <p>
                Deployify covers the day-to-day work around a site: domains, releases, collaborators, and
                traffic. Nothing here is a placeholder for a feature we have not built.
              </p>
            </div>
            <div className="landing-capabilities">
              {capabilities.map((item, i) => (
                <div className="landing-capability" key={item.title}>
                  <span className="landing-capability-index">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section>
          <div className="section-container landing-cli">
            <div>
              <div className="landing-kicker">Command line</div>
              <h2 className="landing-cli-title">
                Prefer the terminal? The same deploy, one command.
              </h2>
              <p>
                The CLI uploads a build folder directly, so it fits into scripts and existing build steps.
                Sign in once, then deploy from any project directory.
              </p>
            </div>
            <div className="landing-code">
              <div className="landing-code-head">terminal</div>
              <pre>
                <span className="c"># sign in once</span>{'\n'}
                <span className="p">$</span> npx deployify-cli-official login{'\n\n'}
                <span className="c"># build, then deploy the output folder</span>{'\n'}
                <span className="p">$</span> npm run build{'\n'}
                <span className="p">$</span> npx deployify-cli-official deploy --dir=dist
              </pre>
            </div>
          </div>
        </section>

        <section className="landing-cta">
          <div className="section-container">
            <h2>Have a build folder? Deploy it now.</h2>
            <p>Create an account, upload the folder or ZIP, and you will have a live link on your first deploy.</p>
            <div className="landing-cta-actions">
              <Link to="/auth" className="landing-button landing-button-primary">Create an account</Link>
              <Link to="/contact" className="landing-button landing-button-secondary">Talk to us</Link>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  )
}
