import { useEffect, useState } from 'react'
import Navbar from '../components/Navbar.jsx'

export default function AdminDashboard() {
  const token = localStorage.getItem('meditrak_token')
  const user = JSON.parse(localStorage.getItem('meditrak_user') || 'null')
  const [analytics, setAnalytics] = useState(null)
  const [pharmacies, setPharmacies] = useState([])
  const [reports, setReports] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`, ...options.headers },
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Request failed.')
    return data
  }

  async function load() {
    const [stats, pending, reportData] = await Promise.all([
      api('/api/admin/analytics'), api('/api/pharmacies/admin/pending'), api('/api/admin/reports'),
    ])
    setAnalytics(stats)
    setPharmacies(pending.pharmacies)
    setReports(reportData.reports)
  }

  useEffect(() => {
    if (!token || user?.role !== 'admin') {
      window.location.assign('/login?next=%2Fadmin')
      return
    }
    load().catch((loadError) => setError(loadError.message))
  }, [])

  async function updatePharmacy(id, status) {
    setBusy(true); setError(''); setMessage('')
    try {
      await api(`/api/pharmacies/admin/${id}/verification`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setMessage(`Pharmacy ${status}.`)
      await load()
    } catch (requestError) { setError(requestError.message) } finally { setBusy(false) }
  }

  async function updateReport(id, status) {
    setBusy(true); setError(''); setMessage('')
    try {
      await api(`/api/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setMessage(`Report marked ${status}.`)
      await load()
    } catch (requestError) { setError(requestError.message) } finally { setBusy(false) }
  }

  const totals = analytics?.totals ?? {}
  const inventory = analytics?.inventory ?? {}
  return (
    <>
      <Navbar />
      <main className="dashboard-page">
        <p className="eyebrow">Platform administration</p>
        <h1>Admin dashboard</h1>
        <p className="dashboard-intro">Review pharmacy registrations, listing reports, and platform activity.</p>
        {error && <p className="error-message" role="alert">{error}</p>}
        {message && <p className="success-message" role="status">{message}</p>}

        <section className="analytics-grid" aria-label="Platform analytics">
          {[
            ['Users', totals.users], ['Pharmacies', totals.pharmacies], ['Medicines', totals.medicines],
            ['Enquiries', totals.enquiries], ['Reservations', totals.reservations], ['Reports', totals.reports],
            ['Available listings', inventory.available_listings], ['Units in stock', inventory.units_in_stock],
          ].map(([label, value]) => <article className="metric-card" key={label}><span>{label}</span><strong>{value ?? '—'}</strong></article>)}
        </section>
        {analytics?.pharmaciesByStatus?.length > 0 && <p className="analytics-note">Pharmacies by status: {analytics.pharmaciesByStatus.map((row) => `${row.verification_status}: ${row.count}`).join(' · ')}</p>}
        {analytics?.reservationsByDay?.length > 0 && <section className="dashboard-panel"><h2>Reservations over the past 14 days</h2><div className="activity-list">{analytics.reservationsByDay.map((row) => <div key={row.day}><time>{new Date(row.day).toLocaleDateString()}</time><span>{row.count} reservations</span></div>)}</div></section>}

        <section className="dashboard-panel">
          <h2>Pharmacy verification queue</h2>
          {pharmacies.map((pharmacy) => <article className="request-row" key={pharmacy.pharmacy_id}>
            <div><strong>{pharmacy.name}</strong><p>{pharmacy.address}, {pharmacy.location} · {pharmacy.contact}</p><small>Owner: {pharmacy.owner_name} · {pharmacy.owner_email}</small></div>
            <div className="card-actions"><button disabled={busy} onClick={() => updatePharmacy(pharmacy.pharmacy_id, 'verified')}>Verify</button><button className="secondary-button" disabled={busy} onClick={() => updatePharmacy(pharmacy.pharmacy_id, 'rejected')}>Reject</button></div>
          </article>)}
          {pharmacies.length === 0 && <p>No pharmacies are waiting for verification.</p>}
        </section>

        <section className="dashboard-panel">
          <h2>Incorrect listing reports</h2>
          {reports.map((report) => <article className="request-row" key={report.report_id}>
            <div><strong>{report.medicine_name} · {report.pharmacy_name}</strong><p>{report.description}</p><small>{report.customer_name} · {report.customer_email} · {new Date(report.created_at).toLocaleString()}</small></div>
            <div className="request-controls"><span className="status-pill">{report.status}</span><select value={report.status} disabled={busy || ['resolved', 'dismissed'].includes(report.status)} onChange={(e) => updateReport(report.report_id, e.target.value)}><option value="open">open</option><option value="reviewed">reviewed</option><option value="resolved">resolved</option><option value="dismissed">dismissed</option></select></div>
          </article>)}
          {reports.length === 0 && <p>No listing reports have been submitted.</p>}
        </section>
      </main>
    </>
  )
}
