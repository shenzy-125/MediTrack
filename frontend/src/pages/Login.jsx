import { useState } from 'react'
import Navbar from '../components/Navbar.jsx'

export default function Login() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'customer' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    try {
      const response = await fetch(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const responseBody = await response.text()
      let data = {}
      if (responseBody.trim()) {
        try {
          data = JSON.parse(responseBody)
        } catch {
          throw new Error(`The API returned a non-JSON response (HTTP ${response.status}). Check the backend terminal for an error.`)
        }
      } else {
        throw new Error(`The API returned an empty response (HTTP ${response.status}). Make sure the backend is running on port 3002 and PostgreSQL is running.`)
      }
      if (!response.ok) throw new Error(data.error || 'Could not sign in. Please try again.')

      if (!data.token || !data.user) {
        throw new Error('The API response did not include a session. Restart the backend and try again.')
      }

      localStorage.setItem('meditrak_token', data.token)
      localStorage.setItem('meditrak_user', JSON.stringify(data.user))
      setMessage(`Welcome${data.user.name ? `, ${data.user.name}` : ''}! You are signed in.`)
      const requestedPath = new URLSearchParams(window.location.search).get('next')
      const defaultPath = data.user.role === 'admin' ? '/admin' : data.user.role === 'pharmacy_owner' ? '/pharmacy' : '/'
      const nextPath = requestedPath?.startsWith('/') ? requestedPath : defaultPath
      window.setTimeout(() => window.location.assign(nextPath), 500)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const registering = mode === 'register'
  return (
    <>
      <Navbar />
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow">MediTrack account</p>
          <h1>{registering ? 'Create your account' : 'Sign in'}</h1>
          <p className="auth-intro">{registering ? 'Join MediTrack to find and reserve medicines.' : 'Sign in to continue to MediTrack.'}</p>
          <form className="auth-form" onSubmit={submit}>
            {registering && <label>Name<input name="name" autoComplete="name" value={form.name} onChange={updateField} required maxLength={120} /></label>}
            <label>Email<input name="email" type="email" autoComplete="email" value={form.email} onChange={updateField} required /></label>
            <label>Password<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={form.password} onChange={updateField} required minLength={registering ? 8 : undefined} /></label>
            {registering && (
              <label>Account type
                <select name="role" value={form.role} onChange={updateField}>
                  <option value="customer">Customer</option>
                  <option value="pharmacy_owner">Pharmacy owner</option>
                </select>
              </label>
            )}
            {error && <p className="error-message" role="alert">{error}</p>}
            {message && <p className="success-message" role="status">{message}</p>}
            <button type="submit" disabled={loading}>{loading ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}</button>
          </form>
          <p className="auth-switch">
            {registering ? 'Already have an account?' : 'New to MediTrack?'}{' '}
            <button type="button" onClick={() => { setMode(registering ? 'login' : 'register'); setError(''); setMessage('') }}>
              {registering ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </section>
      </main>
    </>
  )
}
