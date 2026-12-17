import { useEffect, useMemo, useState } from 'react'
import './AdminDashboard.css'

const navigation = [
  { id: 'overview', label: 'Overview', icon: '◫', group: 'Workspace' },
  { id: 'intelligence', label: 'Inventory intelligence', icon: '✦', group: 'Workspace' },
  { id: 'products', label: 'Products', icon: '▦', group: 'Workspace' },
  { id: 'orders', label: 'Orders & reservations', icon: '↗', group: 'Workspace' },
  { id: 'sales', label: 'Sales analytics', icon: '⌁', group: 'Insights' },
  { id: 'customers', label: 'Customers', icon: '◎', group: 'Insights' },
  { id: 'suppliers', label: 'Suppliers', icon: '⌘', group: 'Insights', unavailable: true },
  { id: 'expiry', label: 'Drug expiry monitor', icon: '◷', group: 'Insights', unavailable: true },
  { id: 'finance', label: 'Financial reports', icon: '◇', group: 'Insights', unavailable: true },
  { id: 'assistant', label: 'AI assistant', icon: '✧', group: 'System' },
  { id: 'settings', label: 'Settings', icon: '⚙', group: 'System' },
]

const sectionCopy = {
  overview: ['Command center', 'A live view of pharmacy operations and platform health.'],
  intelligence: ['Inventory intelligence', 'Spot low availability and stock risks across verified pharmacies.'],
  products: ['Product catalog', 'Browse medicines currently tracked by MediTrack.'],
  orders: ['Orders & reservations', 'Review reservations placed by customers.'],
  sales: ['Sales analytics', 'Reservation activity is available; payment and revenue records are not tracked yet.'],
  customers: ['Customers', 'Customer accounts and their MediTrack activity.'],
  suppliers: ['Suppliers', 'Supplier records are not part of the current MediTrack data model.'],
  expiry: ['Drug expiry monitor', 'Expiry dates are not stored in the current inventory model.'],
  finance: ['Financial reports', 'Payment and revenue records are not currently tracked.'],
  assistant: ['AI assistant', 'Operational guidance based on the inventory data currently available.'],
  settings: ['Workspace settings', 'Administrator account and local workspace status.'],
}

function readUser() {
  try { return JSON.parse(localStorage.getItem('meditrak_user') || 'null') } catch { return null }
}

function dateLabel(value, options = { dateStyle: 'medium' }) {
  return value ? new Intl.DateTimeFormat(undefined, options).format(new Date(value)) : '—'
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(Number(value) || 0)
}

export default function AdminDashboard() {
  const token = localStorage.getItem('meditrak_token')
  const user = readUser()
  const [section, setSection] = useState('overview')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [analytics, setAnalytics] = useState(null)
  const [pharmacies, setPharmacies] = useState([])
  const [reports, setReports] = useState([])
  const [reservations, setReservations] = useState([])
  const [customers, setCustomers] = useState([])
  const [products, setProducts] = useState([])
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)

  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`, ...options.headers },
    })
    const text = await response.text()
    let data = {}
    try { data = text ? JSON.parse(text) : {} } catch { throw new Error(`API response was not valid JSON (HTTP ${response.status}).`) }
    if (!response.ok) throw new Error(data.error || `Request failed (HTTP ${response.status}).`)
    return data
  }

  async function load() {
    setError('')
    const [stats, pending, reportData, reservationData, customerData, productData] = await Promise.all([
      api('/api/admin/analytics'),
      api('/api/pharmacies/admin/pending'),
      api('/api/admin/reports'),
      api('/api/admin/reservations'),
      api('/api/admin/customers'),
      api('/api/medicines/catalog'),
    ])
    setAnalytics(stats)
    setPharmacies(pending.pharmacies)
    setReports(reportData.reports)
    setReservations(reservationData.reservations)
    setCustomers(customerData.customers)
    setProducts(productData.medicines)
    setLastUpdated(new Date())
  }

  useEffect(() => {
    if (!token || user?.role !== 'admin') {
      window.location.assign('/login?next=%2Fadmin')
      return
    }
    load().catch((loadError) => setError(loadError.message)).finally(() => setLoading(false))
  }, [])

  const totals = analytics?.totals ?? {}
  const inventory = analytics?.inventory ?? {}
  const openReports = reports.filter((report) => ['open', 'reviewed'].includes(report.status))
  const alertCount = pharmacies.length + openReports.filter((report) => report.status === 'open').length
  const current = navigation.find((item) => item.id === section) ?? navigation[0]
  const query = search.trim().toLowerCase()
  const filteredProducts = useMemo(() => products.filter((item) => `${item.name} ${item.category} ${item.manufacturer ?? ''}`.toLowerCase().includes(query)), [products, query])
  const filteredCustomers = useMemo(() => customers.filter((item) => `${item.name} ${item.email}`.toLowerCase().includes(query)), [customers, query])
  const filteredReservations = useMemo(() => reservations.filter((item) => `${item.medicine_name} ${item.customer_name} ${item.pharmacy_name} ${item.status}`.toLowerCase().includes(query)), [reservations, query])

  async function updatePharmacy(id, status) {
    setBusyId(`pharmacy-${id}`); setToast('')
    try {
      await api(`/api/pharmacies/admin/${id}/verification`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setToast(`${status === 'verified' ? 'Pharmacy verified' : 'Pharmacy rejected'}.`)
      await load()
    } catch (requestError) { setError(requestError.message) } finally { setBusyId(null) }
  }

  async function updateReport(id, status) {
    setBusyId(`report-${id}`); setToast('')
    try {
      await api(`/api/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setToast(`Report marked ${status}.`)
      await load()
    } catch (requestError) { setError(requestError.message) } finally { setBusyId(null) }
  }

  function signOut() {
    localStorage.removeItem('meditrak_token')
    localStorage.removeItem('meditrak_user')
    window.location.assign('/')
  }

  function navigate(next) {
    setSection(next)
    setMobileNav(false)
    setSearch('')
  }

  const pharmacyStatus = analytics?.pharmaciesByStatus ?? []
  const verifiedCount = Number(pharmacyStatus.find((item) => item.verification_status === 'verified')?.count || 0)
  const pendingCount = Number(pharmacyStatus.find((item) => item.verification_status === 'pending')?.count || 0)
  const availableCount = Number(inventory.available_listings || 0)
  const unavailableCount = Number(inventory.unavailable_listings || 0)

  return (
    <div className={`admin-app ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileNav && <button className="admin-mobile-scrim" aria-label="Close menu" onClick={() => setMobileNav(false)} />}
      <aside className={`admin-sidebar ${mobileNav ? 'mobile-open' : ''}`}>
        <a className="admin-brand" href="/" aria-label="MediTrack home">
          <span className="brand-mark"><span>+</span></span>
          <span className="brand-copy"><strong>MediTrack</strong><small>PHARMACY INTELLIGENCE</small></span>
        </a>
        <div className="workspace-switch"><span className="workspace-dot" /><span className="workspace-copy"><strong>Northstar workspace</strong><small>Administrator console</small></span><span className="workspace-chevron">⌄</span></div>
        <nav className="admin-nav" aria-label="Admin dashboard sections">
          {['Workspace', 'Insights', 'System'].map((group) => (
            <div className="nav-group" key={group}>
              <p className="nav-group-label">{group}</p>
              {navigation.filter((item) => item.group === group).map((item) => (
                <button key={item.id} className={`admin-nav-item ${section === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)} title={collapsed ? item.label : undefined}>
                  <span className="nav-icon">{item.icon}</span><span className="nav-label">{item.label}</span>
                  {item.id === 'overview' && alertCount > 0 && <span className="nav-count">{alertCount}</span>}
                  {item.unavailable && <span className="soon-dot" title="Data source not connected" />}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="plan-card"><span className="plan-spark">✦</span><div className="plan-copy"><strong>Developer workspace</strong><small>Local environment</small></div><span className="plan-status">ACTIVE</span></div>
          <button className="support-link" onClick={() => navigate('settings')}><span className="nav-icon">?</span><span className="nav-label">Help & support</span></button>
          <div className="sidebar-profile"><div className="avatar">{(user?.name || 'A').slice(0, 1).toUpperCase()}</div><div className="profile-copy"><strong>{user?.name || 'Administrator'}</strong><small>{user?.email || 'Admin account'}</small></div><button className="profile-more" aria-label="Sign out" onClick={signOut}>⋯</button></div>
        </div>
        <button className="collapse-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? '›' : '‹'}</button>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="mobile-menu-button" aria-label="Open navigation" onClick={() => setMobileNav(true)}>☰</button>
          <div className="page-heading"><div className="breadcrumb">MEDITRACK <span>/</span> ADMIN</div><h1>{sectionCopy[section][0]}</h1><p>{sectionCopy[section][1]}</p></div>
          <div className="topbar-actions">
            <label className="global-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search workspace" aria-label="Search workspace" /><kbd>⌘ K</kbd></label>
            <span className={`system-state ${error ? 'is-error' : loading ? 'is-loading' : ''}`}><i /> {error ? 'API ERROR' : loading ? 'CONNECTING' : 'API CONNECTED'}</span>
            <div className="notification-wrap">
              <button className="icon-button notification-button" onClick={() => setNotificationsOpen((open) => !open)} aria-label={`${alertCount} notifications`}><span>♧</span>{alertCount > 0 && <i />}</button>
              {notificationsOpen && <div className="notification-popover"><strong>Needs your attention</strong><p>{pharmacies.length} pharmacy verification{pharmacies.length === 1 ? '' : 's'}</p><p>{openReports.filter((report) => report.status === 'open').length} open listing reports</p><button onClick={() => { navigate(pharmacies.length ? 'overview' : 'overview'); setNotificationsOpen(false) }}>Review queue</button></div>}
            </div>
            <button className="icon-button refresh-button" onClick={() => load().catch((loadError) => setError(loadError.message))} aria-label="Refresh dashboard">↻</button>
          </div>
        </header>

        <main className="admin-content">
          <div className="content-meta"><span>Overview / {current.label}</span><span>{lastUpdated ? `Updated ${dateLabel(lastUpdated, { hour: 'numeric', minute: '2-digit' })}` : 'Waiting for data'}</span></div>
          {error && <div className="admin-alert error" role="alert"><span>!</span><div><strong>Couldn’t load dashboard data</strong><p>{error}</p></div><button onClick={() => load().catch((loadError) => setError(loadError.message))}>Retry</button></div>}
          {toast && <div className="admin-alert success" role="status"><span>✓</span><div>{toast}</div><button onClick={() => setToast('')} aria-label="Dismiss">×</button></div>}
          {loading ? <div className="loading-state"><span className="loader-ring" /><p>Connecting to MediTrack services…</p></div> : <>
            {section === 'overview' && <Overview analytics={analytics} totals={totals} inventory={inventory} pending={pharmacies} reports={reports} loadingId={busyId} onVerify={updatePharmacy} onReport={updateReport} />}
            {section === 'intelligence' && <Intelligence inventory={inventory} pharmacies={pharmacies} products={products} />}
            {section === 'products' && <Products products={filteredProducts} search={search} />}
            {section === 'orders' && <Orders reservations={filteredReservations} search={search} />}
            {section === 'sales' && <Sales analytics={analytics} totals={totals} />}
            {section === 'customers' && <Customers customers={filteredCustomers} />}
            {section === 'suppliers' && <Unavailable title="Supplier management" message="Supplier accounts, purchase orders, and supplier contacts are not represented in MediTrack’s current schema." />}
            {section === 'expiry' && <Unavailable title="Expiry monitoring" message="Inventory currently tracks quantity, price, and update time. Add expiry dates to inventory batches before showing expiry alerts." />}
            {section === 'finance' && <Unavailable title="Financial reporting" message="MediTrack records listed prices and reservations, but not payments, invoices, or settlement data. Revenue totals would be misleading until those records exist." />}
            {section === 'assistant' && <Assistant inventory={inventory} pending={pharmacies.length} reports={openReports.length} />}
            {section === 'settings' && <Settings user={user} lastUpdated={lastUpdated} onSignOut={signOut} />}
          </>}
        </main>
      </div>
    </div>
  )
}

function Overview({ analytics, totals, inventory, pending, reports, loadingId, onVerify, onReport }) {
  const metrics = [
    { label: 'Registered pharmacies', value: totals.pharmacies, detail: `${totals.users ?? 0} platform accounts`, icon: '⌂', tint: 'cyan' },
    { label: 'Available listings', value: inventory.available_listings, detail: `${inventory.units_in_stock ?? 0} units in stock`, icon: '▦', tint: 'lime' },
    { label: 'Reservations', value: totals.reservations, detail: 'All-time customer requests', icon: '↗', tint: 'purple' },
    { label: 'Open reports', value: reports.filter((item) => item.status === 'open').length, detail: `${pending.length} pharmacies awaiting review`, icon: '◉', tint: 'pink' },
  ]
  return <>
    <section className="welcome-row"><div><span className="live-label"><i /> PLATFORM OVERVIEW</span><h2>Good day, Admin<span className="lime-period">.</span></h2><p>Here’s what’s happening across your pharmacy network.</p></div><div className="welcome-date"><span>REPORTING PERIOD</span><strong>Last 14 days</strong></div></section>
    <section className="metric-grid">{metrics.map((metric) => <article className="metric-card-dark" key={metric.label}><div className="metric-top"><span>{metric.label}</span><span className={`metric-icon ${metric.tint}`}>{metric.icon}</span></div><strong className="metric-value">{formatNumber(metric.value)}</strong><div className="metric-detail"><span className={`detail-pip ${metric.tint}`} />{metric.detail}</div><div className="metric-glow" /></article>)}</section>

    <section className="overview-grid">
      <article className="panel-dark activity-panel"><div className="panel-heading"><div><span className="panel-kicker">ACTIVITY PULSE</span><h3>Reservation activity</h3></div><span className="panel-tag">14 DAYS</span></div><ActivityChart rows={analytics?.reservationsByDay ?? []} /></article>
      <article className="panel-dark inventory-health"><div className="panel-heading"><div><span className="panel-kicker">STOCK VISIBILITY</span><h3>Inventory health</h3></div><span className="health-dot" /></div><div className="donut-wrap"><div className="inventory-donut" style={{ '--available-share': `${inventory.available_listings ? Math.round((inventory.available_listings / (Number(inventory.available_listings) + Number(inventory.unavailable_listings || 0))) * 100) : 0}%` }}><div><strong>{formatNumber(inventory.available_listings)}</strong><small>available</small></div></div></div><div className="legend-row"><span><i className="legend-lime" />In stock <b>{formatNumber(inventory.available_listings)}</b></span><span><i className="legend-muted" />Unavailable <b>{formatNumber(inventory.unavailable_listings)}</b></span></div></article>
    </section>

    <section className="overview-grid lower-grid">
      <article className="panel-dark queue-panel"><div className="panel-heading"><div><span className="panel-kicker">REVIEW REQUIRED</span><h3>Pharmacy verification</h3></div><span className="count-badge">{pending.length} PENDING</span></div>{pending.length ? <div className="data-table-wrap"><table className="dark-table"><thead><tr><th>PHARMACY</th><th>LOCATION</th><th>OWNER</th><th>SUBMITTED</th><th>ACTION</th></tr></thead><tbody>{pending.slice(0, 5).map((pharmacy) => <tr key={pharmacy.pharmacy_id}><td><strong>{pharmacy.name}</strong><small>{pharmacy.address}</small></td><td>{pharmacy.location}</td><td>{pharmacy.owner_name}<small>{pharmacy.owner_email}</small></td><td>{dateLabel(pharmacy.created_at)}</td><td><button className="table-action" onClick={() => onVerify(pharmacy.pharmacy_id, 'verified')} disabled={loadingId === `pharmacy-${pharmacy.pharmacy_id}`}>Verify <span>↗</span></button></td></tr>)}</tbody></table></div> : <EmptyState icon="✓" title="Verification queue is clear" text="New pharmacy registrations will appear here." />}</article>
      <article className="panel-dark reports-panel"><div className="panel-heading"><div><span className="panel-kicker">TRUST & SAFETY</span><h3>Listing reports</h3></div><span className="count-badge muted">{reports.filter((item) => item.status === 'open').length} OPEN</span></div>{reports.filter((item) => item.status === 'open').slice(0, 4).map((report) => <div className="report-item" key={report.report_id}><span className="report-alert">!</span><div><strong>{report.medicine_name}</strong><small>{report.pharmacy_name} · {report.description}</small></div><button aria-label="Mark report reviewed" onClick={() => onReport(report.report_id, 'reviewed')} disabled={loadingId === `report-${report.report_id}`}>✓</button></div>)}{reports.filter((item) => item.status === 'open').length === 0 && <EmptyState icon="✓" title="No open reports" text="Reported listings will be shown here." />}</article>
    </section>
  </>
}

function ActivityChart({ rows }) {
  if (!rows.length) return <div className="chart-empty"><span>⌁</span><p>No reservations recorded in the last 14 days.</p></div>
  const counts = rows.map((row) => Number(row.count))
  const max = Math.max(...counts, 1)
  const points = counts.map((count, index) => `${32 + index * (536 / Math.max(counts.length - 1, 1))},${170 - (count / max) * 125}`).join(' ')
  return <div className="activity-chart"><div className="chart-summary"><strong>{formatNumber(counts.reduce((sum, value) => sum + value, 0))}</strong><span>reservations in period</span></div><svg viewBox="0 0 600 200" role="img" aria-label="Reservations by day chart"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#c8ff45" stopOpacity=".24" /><stop offset="1" stopColor="#c8ff45" stopOpacity="0" /></linearGradient></defs><path className="chart-gridline" d="M30 45H570M30 95H570M30 145H570" /><polygon points={`32,180 ${points} 568,180`} fill="url(#chart-fill)" /><polyline points={points} fill="none" stroke="#c8ff45" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{rows.map((row, index) => <circle key={row.day} cx={32 + index * (536 / Math.max(rows.length - 1, 1))} cy={170 - (Number(row.count) / max) * 125} r="4" fill="#c8ff45" stroke="#0e1b24" strokeWidth="2" />)}</svg><div className="chart-axis"><span>{dateLabel(rows[0].day)}</span><span>{dateLabel(rows.at(-1).day)}</span></div></div>
}

function Intelligence({ inventory, pharmacies, products }) {
  const available = Number(inventory.available_listings || 0)
  const unavailable = Number(inventory.unavailable_listings || 0)
  const units = Number(inventory.units_in_stock || 0)
  return <div className="section-stack"><div className="metric-grid compact-metrics">{[['Available listings', available], ['Unavailable listings', unavailable], ['Units on hand', units], ['Catalog medicines', products.length]].map(([label, value]) => <article className="metric-card-dark" key={label}><div className="metric-top"><span>{label}</span><span className="metric-icon lime">✦</span></div><strong className="metric-value">{formatNumber(value)}</strong><div className="metric-detail">Across {formatNumber(pharmacies.length ? pharmacies.length : 0)} pharmacies awaiting verification</div></article>)}</div><article className="panel-dark insight-card"><span className="ai-orbit">✦</span><div><span className="panel-kicker">INVENTORY SIGNALS · RULE-BASED</span><h3>Operational signals</h3><p>{unavailable > 0 ? `${unavailable} pharmacy listings currently have zero stock and will not appear in customer search.` : 'No zero-stock listings are currently recorded.'} {available === 0 ? 'There are no available inventory listings yet.' : `${available} listings are visible to customers.`}</p><small>These are direct summaries of stored inventory data, not generated AI predictions.</small></div></article><article className="panel-dark"><div className="panel-heading"><div><span className="panel-kicker">DATA COVERAGE</span><h3>What the platform can monitor</h3></div></div><div className="coverage-grid"><div><b>Stock quantity</b><span>Tracked by medicine and pharmacy</span></div><div><b>Listed price</b><span>Compared across verified pharmacies</span></div><div><b>Last updated</b><span>Timestamp stored on each inventory change</span></div><div className="coverage-missing"><b>Expiry dates</b><span>Not yet captured in the inventory model</span></div></div></article></div>
}

function Products({ products, search }) {
  return <article className="panel-dark section-table"><div className="panel-heading"><div><span className="panel-kicker">MEDICINE DATA</span><h3>Product catalog</h3></div><span className="panel-tag">{products.length} ITEMS</span></div><div className="data-table-wrap"><table className="dark-table"><thead><tr><th>MEDICINE</th><th>MANUFACTURER</th><th>CATEGORY</th><th>CATALOG ID</th></tr></thead><tbody>{products.map((item) => <tr key={item.medicine_id}><td><strong>{item.name}</strong></td><td>{item.manufacturer || '—'}</td><td><span className="table-chip">{item.category}</span></td><td>MED-{item.medicine_id}</td></tr>)}</tbody></table>{!products.length && <EmptyState icon="⌕" title={search ? 'No matching medicines' : 'No medicines yet'} text="Try another search or add medicines from the pharmacy workspace." />}</div></article>
}

function Orders({ reservations, search }) {
  return <article className="panel-dark section-table"><div className="panel-heading"><div><span className="panel-kicker">CUSTOMER ACTIVITY</span><h3>Reservations</h3></div><span className="panel-tag">LATEST {reservations.length}</span></div><div className="data-table-wrap"><table className="dark-table"><thead><tr><th>MEDICINE</th><th>PHARMACY</th><th>CUSTOMER</th><th>QUANTITY</th><th>STATUS</th><th>CREATED</th></tr></thead><tbody>{reservations.map((item) => <tr key={item.reservation_id}><td><strong>{item.medicine_name}</strong></td><td>{item.pharmacy_name}<small>{item.location}</small></td><td>{item.customer_name}<small>{item.customer_email}</small></td><td>{item.quantity}</td><td><span className={`state-chip ${item.status}`}>{item.status}</span></td><td>{dateLabel(item.created_at)}</td></tr>)}</tbody></table>{!reservations.length && <EmptyState icon="↗" title={search ? 'No matching reservations' : 'No reservations yet'} text="Customer reservation activity will appear here." />}</div></article>
}

function Sales({ analytics, totals }) {
  return <div className="section-stack"><div className="metric-grid compact-metrics"><article className="metric-card-dark"><div className="metric-top"><span>Reservations</span><span className="metric-icon purple">↗</span></div><strong className="metric-value">{formatNumber(totals.reservations)}</strong><div className="metric-detail">All-time requests recorded</div></article><article className="metric-card-dark"><div className="metric-top"><span>Revenue</span><span className="metric-icon pink">₹</span></div><strong className="metric-value">—</strong><div className="metric-detail">Payment data not tracked</div></article></div><article className="panel-dark"><div className="panel-heading"><div><span className="panel-kicker">DEMAND ACTIVITY</span><h3>Reservations over time</h3></div><span className="panel-tag">14 DAYS</span></div><ActivityChart rows={analytics?.reservationsByDay ?? []} /><p className="data-note">Reservations show demand activity, not completed sales. MediTrack does not currently record payment or order totals.</p></article></div>
}

function Customers({ customers }) {
  return <article className="panel-dark section-table"><div className="panel-heading"><div><span className="panel-kicker">CUSTOMER ACCOUNTS</span><h3>Customer directory</h3></div><span className="panel-tag">{customers.length} ACCOUNTS</span></div><div className="data-table-wrap"><table className="dark-table"><thead><tr><th>CUSTOMER</th><th>JOINED</th><th>ENQUIRIES</th><th>RESERVATIONS</th></tr></thead><tbody>{customers.map((item) => <tr key={item.user_id}><td><strong>{item.name}</strong><small>{item.email}</small></td><td>{dateLabel(item.created_at)}</td><td>{item.enquiries}</td><td>{item.reservations}</td></tr>)}</tbody></table>{!customers.length && <EmptyState icon="◎" title="No customer accounts yet" text="Customer accounts will appear after registration." />}</div></article>
}

function Assistant({ inventory, pending, reports }) {
  const available = Number(inventory.available_listings || 0)
  const unavailable = Number(inventory.unavailable_listings || 0)
  const suggestions = [
    pending ? `${pending} pharmacy profile${pending === 1 ? '' : 's'} need verification before appearing in customer search.` : 'The pharmacy verification queue is clear.',
    reports ? `${reports} listing report${reports === 1 ? '' : 's'} need review.` : 'There are no open listing reports.',
    unavailable ? `${unavailable} listings have zero stock and are hidden from availability results.` : `${available} currently available listings are visible to customers.`,
  ]
  return <div className="section-stack"><article className="panel-dark assistant-hero"><span className="assistant-mark">✧</span><div><span className="panel-kicker">MEDI INTELLIGENCE</span><h3>Operations briefing</h3><p>Quick summaries based on current database counts.</p></div><span className="panel-tag">RULE-BASED</span></article><article className="panel-dark"><div className="panel-heading"><div><span className="panel-kicker">SUGGESTED ACTIONS</span><h3>What needs attention</h3></div></div>{suggestions.map((item, index) => <div className="suggestion-row" key={item}><span>{String(index + 1).padStart(2, '0')}</span><p>{item}</p></div>)}<p className="data-note">This dashboard does not connect to an AI model. These operational notes are derived directly from current MediTrack data.</p></article></div>
}

function Settings({ user, lastUpdated, onSignOut }) {
  return <div className="section-stack"><article className="panel-dark settings-card"><span className="panel-kicker">ADMINISTRATOR PROFILE</span><div className="settings-profile"><div className="avatar large">{(user?.name || 'A').slice(0, 1).toUpperCase()}</div><div><h3>{user?.name || 'Administrator'}</h3><p>{user?.email || 'No email available'}</p><span className="state-chip verified">ADMIN ACCESS</span></div></div><div className="settings-row"><span>Role</span><strong>{user?.role || 'admin'}</strong></div><div className="settings-row"><span>Environment</span><strong>Local development</strong></div><div className="settings-row"><span>Last dashboard refresh</span><strong>{lastUpdated ? dateLabel(lastUpdated, { dateStyle: 'medium', timeStyle: 'short' }) : 'Not refreshed'}</strong></div><button className="danger-button" onClick={onSignOut}>Sign out</button></article></div>
}

function Unavailable({ title, message }) {
  return <article className="panel-dark unavailable-card"><span className="unavailable-icon">◌</span><span className="panel-kicker">DATA SOURCE NOT CONNECTED</span><h3>{title}</h3><p>{message}</p><span className="panel-tag">MODULE NOT TRACKED</span></article>
}

function EmptyState({ icon, title, text }) {
  return <div className="empty-state"><span>{icon}</span><strong>{title}</strong><p>{text}</p></div>
}
