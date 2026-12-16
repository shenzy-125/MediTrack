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

  useEffect(() => {
    if (!query) {
      setError('Enter a medicine name to search.')
      setLoading(false)
      return
    }

    const searchParams = new URLSearchParams({ q: query })
    if (location) searchParams.set('location', location)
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
  }, [query, location])

  return (
    <>
      <Navbar />
      <main className="results-page">
        <p className="eyebrow">Medicine availability</p>
        <h1>Results for “{query || 'your search'}”</h1>
        {location && <p className="results-location">Near {location}</p>}
        {loading && <p role="status">Searching nearby pharmacies…</p>}
        {error && !loading && <p className="error-message" role="alert">{error}</p>}
        {!loading && !error && results.length === 0 && (
          <p>No pharmacies currently list this medicine. Try another spelling or location.</p>
        )}
        {!loading && results.length > 0 && (
          <section className="results-list" aria-label="Available pharmacies">
            {results.map((medicine) => (
              <MedicineCard key={`${medicine.pharmacy_id}-${medicine.medicine_id}`} medicine={medicine} />
            ))}
          </section>
        )}
      </main>
    </>
  )
}
