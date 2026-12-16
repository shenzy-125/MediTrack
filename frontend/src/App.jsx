import Home from './pages/Home.jsx'
import SearchResults from './pages/SearchResults.jsx'
import Login from './pages/Login.jsx'
import './styles/App.css'

function App() {
  if (window.location.pathname === '/search') return <SearchResults />
  if (window.location.pathname === '/login') return <Login />
  return <Home />
}

export default App
