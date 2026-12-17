import Home from './pages/Home.jsx'
import SearchResults from './pages/SearchResults.jsx'
import Login from './pages/Login.jsx'
import PharmacyDashboard from './pages/PharmacyDashboard.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import './styles/App.css'

function App() {
  if (window.location.pathname === '/search') return <SearchResults />
  if (window.location.pathname === '/login') return <Login />
  if (window.location.pathname === '/pharmacy') return <PharmacyDashboard />
  if (window.location.pathname === '/admin') return <AdminDashboard />
  return <Home />
}

export default App
