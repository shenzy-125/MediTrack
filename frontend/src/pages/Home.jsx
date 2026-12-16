import { useState } from 'react'
import Navbar from '../components/Navbar.jsx'
import SearchBar from '../components/SearchBar.jsx'

export default function Home() {
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const params = new URLSearchParams({ q: query.trim() })
    if (location.trim()) params.set('location', location.trim())
    window.location.assign(`/search?${params.toString()}`)
  }

  return (
    <>
      <Navbar />
      <main className="home-page">
        <p className="eyebrow">Medicine availability near you</p>
        <h1>Find your medicine nearby</h1>
        <p>Search local pharmacy stock before you make the trip.</p>
        <SearchBar
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          location={location}
          onLocationChange={(event) => setLocation(event.target.value)}
          onSubmit={handleSubmit}
        />
      </main>
    </>
  )
}
