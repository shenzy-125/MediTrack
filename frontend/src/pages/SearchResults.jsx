import { useEffect, useState } from 'react'
import Navbar from '../components/Navbar.jsx'
import MedicineCard from '../components/MedicineCard.jsx'

export default function SearchResults() {
  const params = new URLSearchParams(window.location.search)
  const query = params.get('q')?.trim() ?? ''
  const location = params.get('location')?.trim() ?? ''
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(Boolean(query))
  const [error, setError] = useState('')
  const [sort, setSort] = useState('location')
  const [actionMessage, setActionMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!query) {
      setError('Enter a medicine name to search.')
      setLoading(false)
      return
    }

    const searchParams = new URLSearchParams({ q: query })
    if (location) searchParams.set('location', location)
    if (sort !== 'location') searchParams.set('sort', sort)
    const controller = new AbortController()

    fetch(`/api/medicines?${searchParams.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Search failed. Please try again.')
        return data.results ?? []
      })
      .then(setResults)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      })
      .finally(() => setLoading(false))

    return () => controller.abort()
  }, [query, location, sort])

  async function customerRequest(path, body, successMessage) {
    const token = localStorage.getItem('meditrak_token')
    const user = JSON.parse(localStorage.getItem('meditrak_user') || 'null')
    if (!token || !user) {
      const next = `${window.location.pathname}${window.location.search}`
      window.location.assign(`/login?next=${encodeURIComponent(next)}`)
      return
    }
    if (user.role !== 'customer') {
      setActionMessage('Use a customer account to send enquiries, reserve medicines, or report listings.')
      return
    }
    setBusy(true)
    setActionMessage('')
    try {
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Request failed.')
      setActionMessage(successMessage)
    } catch (requestError) {
      setActionMessage(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Navbar />
      <main className="results-page">
        <p className="eyebrow">Medicine availability</p>
        <h1>Results for “{query || 'your search'}”</h1>
        {location && <p className="results-location">Near {location}</p>}
        <label className="sort-control">Sort by
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="location">Location</option>
            <option value="price_asc">Lowest price</option>
            <option value="price_desc">Highest price</option>
          </select>
        </label>
        {actionMessage && <p role="status" className="action-message">{actionMessage}</p>}
        {loading && <p role="status">Searching nearby pharmacies…</p>}
        {error && !loading && <p className="error-message" role="alert">{error}</p>}
        {!loading && !error && results.length === 0 && (
          <p>No pharmacies currently list this medicine. Try another spelling or location.</p>
        )}
        {!loading && results.length > 0 && (
          <section className="results-list" aria-label="Available pharmacies">
            {results.map((medicine) => (
              <MedicineCard
                key={`${medicine.pharmacy_id}-${medicine.medicine_id}`}
                medicine={medicine}
                busy={busy}
                onReserve={(item) => customerRequest('/api/reservations', { pharmacyId: item.pharmacy_id, medicineId: item.medicine_id, quantity: 1 }, `Reserved one ${item.medicine_name} at ${item.pharmacy_name}.`)}
                onEnquire={(item, message) => customerRequest('/api/enquiries', { pharmacyId: item.pharmacy_id, medicineId: item.medicine_id, message }, `Your enquiry was sent to ${item.pharmacy_name}.`)}
                onReport={(item) => customerRequest('/api/reports', { pharmacyId: item.pharmacy_id, medicineId: item.medicine_id }, 'Thanks. Your listing report was submitted for review.')}
              />
            ))}
          </section>
        )}
      </main>
    </>
  )
}
