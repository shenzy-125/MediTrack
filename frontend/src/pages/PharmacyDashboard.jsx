import { useEffect, useState } from 'react'
import Navbar from '../components/Navbar.jsx'

export default function PharmacyDashboard() {
  const token = localStorage.getItem('meditrak_token')
  const user = JSON.parse(localStorage.getItem('meditrak_user') || 'null')
  const [pharmacy, setPharmacy] = useState(null)
  const [profile, setProfile] = useState({ name: '', address: '', location: '', contact: '' })
  const [inventory, setInventory] = useState([])
  const [catalog, setCatalog] = useState([])
  const [selectedMedicine, setSelectedMedicine] = useState('')
  const [newItem, setNewItem] = useState({ quantity: 0, price: '' })
  const [newMedicine, setNewMedicine] = useState({ name: '', manufacturer: '', category: '', quantity: 0, price: '' })
  const [enquiries, setEnquiries] = useState([])
  const [reservations, setReservations] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`, ...options.headers },
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Request failed.')
    return data
  }

  async function loadOwnerData(ownerPharmacy) {
    if (!ownerPharmacy) return
    const [stock, enquiryData, reservationData] = await Promise.all([
      api('/api/pharmacies/mine/inventory'), api('/api/enquiries'), api('/api/reservations/owner'),
    ])
    setInventory(stock.inventory)
    setEnquiries(enquiryData.enquiries)
    setReservations(reservationData.reservations)
  }

  useEffect(() => {
    if (!token || user?.role !== 'pharmacy_owner') {
      window.location.assign('/login?next=%2Fpharmacy')
      return
    }
    Promise.all([api('/api/pharmacies/mine'), api('/api/medicines/catalog')])
      .then(async ([mine, medicineData]) => {
        setPharmacy(mine.pharmacy)
        if (mine.pharmacy) setProfile({ name: mine.pharmacy.name, address: mine.pharmacy.address, location: mine.pharmacy.location, contact: mine.pharmacy.contact })
        setCatalog(medicineData.medicines)
        await loadOwnerData(mine.pharmacy)
      })
      .catch((loadError) => setError(loadError.message))
  }, [])

  async function saveProfile(event) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      const data = await api(pharmacy ? '/api/pharmacies/mine' : '/api/pharmacies', {
        method: pharmacy ? 'PATCH' : 'POST', body: JSON.stringify(profile),
      })
      setPharmacy(data.pharmacy)
      setMessage('Pharmacy profile saved. It is pending administrator verification.')
      await loadOwnerData(data.pharmacy)
    } catch (saveError) { setError(saveError.message) } finally { setBusy(false) }
  }

  async function saveInventory(items) {
    if (!pharmacy) return
    const data = await api(`/api/pharmacies/${pharmacy.pharmacy_id}/inventory`, {
      method: 'PUT', body: JSON.stringify({ items }),
    })
    await loadOwnerData(pharmacy)
    setMessage(`Inventory saved (${data.updated} item${data.updated === 1 ? '' : 's'}).`)
  }

  async function addExistingMedicine(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const item = { medicineId: Number(selectedMedicine), quantity: Number(newItem.quantity), price: Number(newItem.price) }
      const existing = inventory.filter((entry) => entry.medicine_id !== item.medicineId)
        .map((entry) => ({ medicineId: entry.medicine_id, quantity: Number(entry.quantity), price: Number(entry.price) }))
      await saveInventory([...existing, item])
      setNewItem({ quantity: 0, price: '' })
    } catch (saveError) { setError(saveError.message) } finally { setBusy(false) }
  }

  async function createMedicineAndStock(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const medicineData = await api('/api/medicines', {
        method: 'POST', body: JSON.stringify({ name: newMedicine.name, manufacturer: newMedicine.manufacturer, category: newMedicine.category }),
      })
      const item = { medicineId: Number(medicineData.medicine.medicine_id), quantity: Number(newMedicine.quantity), price: Number(newMedicine.price) }
      const existing = inventory.filter((entry) => entry.medicine_id !== item.medicineId)
        .map((entry) => ({ medicineId: entry.medicine_id, quantity: Number(entry.quantity), price: Number(entry.price) }))
      await saveInventory([...existing, item])
      setCatalog((current) => current.some((medicine) => medicine.medicine_id === item.medicineId) ? current : [...current, medicineData.medicine].sort((a, b) => a.name.localeCompare(b.name)))
      setNewMedicine({ name: '', manufacturer: '', category: '', quantity: 0, price: '' })
    } catch (saveError) { setError(saveError.message) } finally { setBusy(false) }
  }

  async function changeStatus(path, id, status, setter, collection, label) {
    setBusy(true); setError(''); setMessage('')
    try {
      await api(`${path}/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setter(collection.map((item) => (item.enquiry_id ?? item.reservation_id) === id ? { ...item, status } : item))
      setMessage(`${label} updated.`)
    } catch (statusError) { setError(statusError.message) } finally { setBusy(false) }
  }

  return (
    <>
      <Navbar />
      <main className="dashboard-page">
        <p className="eyebrow">Pharmacy workspace</p>
        <h1>Pharmacy dashboard</h1>
        <p className="dashboard-intro">Manage your profile, stock, and customer requests.</p>
        {error && <p className="error-message" role="alert">{error}</p>}
        {message && <p className="success-message" role="status">{message}</p>}

        <section className="dashboard-panel">
          <h2>Pharmacy profile</h2>
          {pharmacy && <p className={`status-pill status-${pharmacy.verification_status}`}>Verification: {pharmacy.verification_status}</p>}
          <form className="dashboard-form profile-grid" onSubmit={saveProfile}>
            <label>Pharmacy name<input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} required /></label>
            <label>Address<input value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} required /></label>
            <label>City or area<input value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} required /></label>
            <label>Contact number<input value={profile.contact} onChange={(e) => setProfile({ ...profile, contact: e.target.value })} required /></label>
            <button disabled={busy}>{pharmacy ? 'Save profile' : 'Submit pharmacy for review'}</button>
          </form>
        </section>

        {pharmacy && <>
          <section className="dashboard-panel">
            <h2>Inventory</h2>
            <div className="inventory-list">
              {inventory.map((item, index) => (
                <form className="inventory-row" key={item.medicine_id} onSubmit={(e) => { e.preventDefault(); saveInventory(inventory.map((row, rowIndex) => rowIndex === index ? { medicineId: row.medicine_id, quantity: Number(row.quantity), price: Number(row.price) } : { medicineId: row.medicine_id, quantity: Number(row.quantity), price: Number(row.price) })).catch((saveError) => setError(saveError.message)) }}>
                  <strong>{item.medicine_name}</strong>
                  <label>Stock<input type="number" min="0" value={item.quantity} onChange={(e) => setInventory(inventory.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: e.target.value } : row))} /></label>
                  <label>Price (₹)<input type="number" min="0" step="0.01" value={item.price} onChange={(e) => setInventory(inventory.map((row, rowIndex) => rowIndex === index ? { ...row, price: e.target.value } : row))} /></label>
                  <small>Updated {new Date(item.updated_at).toLocaleString()}</small>
                  <button type="submit" disabled={busy}>Save</button>
                </form>
              ))}
              {inventory.length === 0 && <p>No inventory added yet.</p>}
            </div>
            <form className="dashboard-form add-stock-form" onSubmit={addExistingMedicine}>
              <h3>Add a medicine from the catalog</h3>
              <label>Medicine<select value={selectedMedicine} onChange={(e) => setSelectedMedicine(e.target.value)} required>
                <option value="">Select medicine</option>{catalog.map((item) => <option key={item.medicine_id} value={item.medicine_id}>{item.name}</option>)}
              </select></label>
              <label>Quantity<input type="number" min="0" value={newItem.quantity} onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })} required /></label>
              <label>Price (₹)<input type="number" min="0" step="0.01" value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} required /></label>
              <button disabled={busy}>Add to inventory</button>
            </form>
            <form className="dashboard-form add-stock-form" onSubmit={createMedicineAndStock}>
              <h3>Add a new medicine to the catalog and stock</h3>
              <label>Medicine name<input value={newMedicine.name} onChange={(e) => setNewMedicine({ ...newMedicine, name: e.target.value })} required /></label>
              <label>Manufacturer<input value={newMedicine.manufacturer} onChange={(e) => setNewMedicine({ ...newMedicine, manufacturer: e.target.value })} /></label>
              <label>Category<input value={newMedicine.category} onChange={(e) => setNewMedicine({ ...newMedicine, category: e.target.value })} required /></label>
              <label>Quantity<input type="number" min="0" value={newMedicine.quantity} onChange={(e) => setNewMedicine({ ...newMedicine, quantity: e.target.value })} required /></label>
              <label>Price (₹)<input type="number" min="0" step="0.01" value={newMedicine.price} onChange={(e) => setNewMedicine({ ...newMedicine, price: e.target.value })} required /></label>
              <button disabled={busy}>Create medicine and add stock</button>
            </form>
          </section>

          <section className="dashboard-panel">
            <h2>Customer enquiries</h2>
            {enquiries.map((item) => <article className="request-row" key={item.enquiry_id}>
              <div><strong>{item.medicine_name}</strong><p>{item.message}</p><small>{item.customer_name} · {item.customer_email} · {new Date(item.created_at).toLocaleString()}</small></div>
              <div className="request-controls"><span className="status-pill">{item.status}</span><select value={item.status} onChange={(e) => changeStatus('/api/enquiries', item.enquiry_id, e.target.value, setEnquiries, enquiries, 'Enquiry')} disabled={busy}><option value="new">new</option><option value="responded">responded</option><option value="closed">closed</option></select></div>
            </article>)}
            {enquiries.length === 0 && <p>No customer enquiries yet.</p>}
          </section>

          <section className="dashboard-panel">
            <h2>Reservations</h2>
            {reservations.map((item) => <article className="request-row" key={item.reservation_id}>
              <div><strong>{item.medicine_name} · {item.quantity}</strong><p>{item.customer_name} · {item.customer_email}</p><small>{new Date(item.created_at).toLocaleString()}</small></div>
              <div className="request-controls"><span className="status-pill">{item.status}</span><select value={item.status} onChange={(e) => changeStatus('/api/reservations', item.reservation_id, e.target.value, setReservations, reservations, 'Reservation')} disabled={busy || ['cancelled', 'fulfilled'].includes(item.status)}>{(item.status === 'pending' ? ['pending', 'confirmed', 'cancelled'] : item.status === 'confirmed' ? ['confirmed', 'cancelled', 'fulfilled'] : [item.status]).map((status) => <option key={status} value={status}>{status}</option>)}</select></div>
            </article>)}
            {reservations.length === 0 && <p>No reservations yet.</p>}
          </section>
        </>}
      </main>
    </>
  )
}
