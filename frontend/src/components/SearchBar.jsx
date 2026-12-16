export default function SearchBar({ value, onChange, location, onLocationChange, onSubmit }) {
  return (
    <form className="search-bar" onSubmit={onSubmit}>
      <label className="visually-hidden" htmlFor="medicine-search">
        Medicine name
      </label>
      <input
        id="medicine-search"
        type="search"
        placeholder="Search medicines"
        value={value}
        onChange={onChange}
      />
      <label className="visually-hidden" htmlFor="location-search">Location (optional)</label>
      <input
        id="location-search"
        type="search"
        placeholder="City or area"
        value={location}
        onChange={onLocationChange}
      />
      <button type="submit">Search</button>
    </form>
  )
}
