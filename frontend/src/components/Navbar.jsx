export default function Navbar() {
  const user = (() => {
    try { return JSON.parse(localStorage.getItem('meditrak_user') || 'null') } catch { return null }
  })()

  function signOut() {
    localStorage.removeItem('meditrak_token')
    localStorage.removeItem('meditrak_user')
    window.location.assign('/')
  }

  return (
    <header className="navbar">
      <a className="brand" href="/">MediTrack</a>
      <nav aria-label="Main navigation">
        <a href="/">Find medicine</a>
        {user?.role === 'pharmacy_owner' && <a href="/pharmacy">Pharmacy dashboard</a>}
        {user?.role === 'admin' && <a href="/admin">Admin</a>}
        {user ? <><span className="nav-user">{user.name}</span><button className="nav-button" type="button" onClick={signOut}>Sign out</button></> : <a href="/login">Sign in</a>}
      </nav>
    </header>
  )
}
