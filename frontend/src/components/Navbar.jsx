export default function Navbar() {
  return (
    <header className="navbar">
      <a className="brand" href="/">MediTrack</a>
      <nav aria-label="Main navigation">
        <a href="/">Find medicine</a>
        <a href="/login">Sign in</a>
      </nav>
    </header>
  )
}
