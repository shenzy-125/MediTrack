import Home from './pages/Home.jsx'
import SearchResults from './pages/SearchResults.jsx'
import Login from './pages/Login.jsx'
import PharmacyDashboard from './pages/PharmacyDashboard.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import AssistantChat from './components/AssistantChat.jsx'
import './styles/App.css'

function App() {
  let page = <Home />
  if (window.location.pathname === '/search') page = <SearchResults />
  if (window.location.pathname === '/login') page = <Login />
  if (window.location.pathname === '/pharmacy') page = <PharmacyDashboard />
  if (window.location.pathname === '/admin') page = <AdminDashboard />
  return <>{page}{window.location.pathname !== '/admin' && window.location.pathname !== '/login' && <AssistantChat />}</>
}

export default App
