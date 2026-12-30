import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { signInWithGoogle, signInWithGithub, signInWithEmail, signUpWithEmail, resetPasswordForEmail } from '../lib/firebase'
import { useAuth } from '../hooks/useAuth'
import '../auth.css'

export default function AuthPage() {
  const [mode, setMode] = useState('signin') // signin | signup
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForgot, setShowForgot] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()

  useEffect(() => {
    if (!authLoading && user) {
      navigate('/dashboard', { replace: true })
    }
  }, [authLoading, navigate, user])

  const validateEmail = (email) => {
    return /\S+@\S+\.\S+/.test(email)
  }

  const getPasswordStrength = (pw) => {
    if (pw.length === 0) return null
    if (pw.length < 6) return 'Weak'
    if (pw.length >= 10 && /[A-Z]/.test(pw) && /[0-9]/.test(pw)) return 'Strong'
    return 'Medium'
  }

  const passwordStrength = getPasswordStrength(password)

  const handleEmail = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      if (mode === 'signin') {
        const { error } = await signInWithEmail(email, password)
        if (error) throw error
        navigate('/dashboard', { replace: true })
      } else {
        const { data, error } = await signUpWithEmail(email, password)
        if (error) throw error
        if (data?.user) navigate('/dashboard', { replace: true })
        else setSuccess('Account created. Check your email to confirm your account.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleProvider = async (signIn) => {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const { data, error } = await signIn()
      if (error) throw error
      if (data?.user) navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle = () => handleProvider(signInWithGoogle)
  const handleGithub = () => handleProvider(signInWithGithub)

  const handleForgot = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const { error } = await resetPasswordForEmail(resetEmail)
      if (error) throw error
      setSuccess('A reset link has been sent to your email.')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const submitDisabled = loading || (mode === 'signup' && !validateEmail(email))

  return (
    <div className="auth-page">
      <div className="auth-wrap">
        <Link to="/" className="auth-back">← Back to home</Link>

        <div className="auth-brand">
          <img src="/logo.png" alt="" />
          <span>Deployify</span>
        </div>

        <div className="auth-card">
          {showForgot ? (
            <form onSubmit={handleForgot}>
              <h1 className="auth-title">Reset your password</h1>
              <p className="auth-lede">Enter the email on your account and we will send a reset link.</p>
              <label className="auth-label" htmlFor="reset-email">Email</label>
              <input
                id="reset-email"
                className="auth-input"
                type="email"
                value={resetEmail}
                onChange={e => setResetEmail(e.target.value)}
                required
                placeholder="you@example.com"
                autoComplete="email"
              />
              {error && <div className="auth-msg auth-msg-error">{error}</div>}
              {success && <div className="auth-msg auth-msg-ok">{success}</div>}
              <button type="submit" disabled={loading} className="auth-submit">
                {loading && <span className="spinner" />}
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
              <button type="button" className="auth-text-button" onClick={() => setShowForgot(false)}>
                Back to sign in
              </button>
            </form>
          ) : (
            <>
              <h1 className="auth-title">{mode === 'signin' ? 'Sign in to Deployify' : 'Create your account'}</h1>

              <div className="auth-providers">
                <button type="button" onClick={handleGoogle} disabled={loading} className="auth-provider">
                  <GoogleIcon /> Continue with Google
                </button>
                <button type="button" onClick={handleGithub} disabled={loading} className="auth-provider">
                  <GithubIcon /> Continue with GitHub
                </button>
              </div>

              <div className="auth-divider"><span>or with email</span></div>

              <form onSubmit={handleEmail}>
                <label className="auth-label" htmlFor="auth-email">Email</label>
                <input
                  id="auth-email"
                  className="auth-input"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  autoComplete="email"
                />

                <div className="auth-label-row">
                  <label className="auth-label" htmlFor="auth-password">Password</label>
                  {mode === 'signin' && (
                    <button type="button" className="auth-text-button auth-inline" onClick={() => setShowForgot(true)}>
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  className="auth-input"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  placeholder={mode === 'signup' ? 'At least 6 characters' : ''}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                />
                {mode === 'signup' && passwordStrength && (
                  <div className="auth-strength">
                    <span className={`auth-strength-bar auth-strength-${passwordStrength.toLowerCase()}`} />
                    <span>{passwordStrength} password</span>
                  </div>
                )}

                {error && <div className="auth-msg auth-msg-error">{error}</div>}
                {success && <div className="auth-msg auth-msg-ok">{success}</div>}

                <button type="submit" disabled={submitDisabled} className="auth-submit">
                  {loading && <span className="spinner" />}
                  {mode === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              </form>
            </>
          )}

          {!showForgot && (
            <p className="auth-switch">
              {mode === 'signin' ? 'New to Deployify?' : 'Already have an account?'}{' '}
              <button
                type="button"
                className="auth-text-button auth-inline"
                onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setSuccess('') }}
              >
                {mode === 'signin' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          )}
        </div>

        <p className="auth-legal">
          By continuing you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.9 0 6.6 1.7 8.1 3.1l6-5.8C34.5 3.5 29.7 1 24 1 14.7 1 6.8 6.7 3.2 14.8l7 5.4C12 14.1 17.5 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.2-.4-4.7H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.4 5.7c4.3-4 6.8-10 6.8-17.2z" />
      <path fill="#FBBC05" d="M10.2 28.6A14.6 14.6 0 019.5 24c0-1.6.3-3.2.7-4.6l-7-5.4A23.9 23.9 0 000 24c0 3.9.9 7.5 2.6 10.7l7.6-6.1z" />
      <path fill="#34A853" d="M24 47c5.7 0 10.5-1.9 14-5.1l-7.4-5.7c-1.9 1.3-4.4 2-6.6 2-6.5 0-12-4.6-14-10.7l-7.4 5.7C6.8 41.3 14.7 47 24 47z" />
    </svg>
  )
}

function GithubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  )
}
