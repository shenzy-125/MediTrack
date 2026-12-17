import { useState } from 'react'

export default function MedicineCard({ medicine, onReserve, onEnquire, onReport, busy }) {
  const [showEnquiry, setShowEnquiry] = useState(false)
  const [message, setMessage] = useState('Can you confirm this medicine is available?')
  const updateTime = medicine.updated_at ? new Date(medicine.updated_at) : null
  const hasValidUpdateTime = Boolean(updateTime && !Number.isNaN(updateTime.getTime()))
  const updatedAt = hasValidUpdateTime
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(updateTime)
    : 'Update time unavailable'
  const stockMayBeStale = !hasValidUpdateTime || Date.now() - updateTime.getTime() > 24 * 60 * 60 * 1000

  return (
    <article className="medicine-card">
      <div className="card-heading">
        <div>
          <h2>{medicine.medicine_name}</h2>
          <p className="pharmacy-name">{medicine.pharmacy_name}</p>
        </div>
        <span className="availability">{medicine.quantity} in stock</span>
      </div>
      <p>{medicine.address}{medicine.location ? `, ${medicine.location}` : ''}</p>
      {medicine.contact && <p>Contact: <a href={`tel:${medicine.contact}`}>{medicine.contact}</a></p>}
      {medicine.manufacturer && <p>Manufacturer: {medicine.manufacturer}</p>}
      <div className="card-footer">
        <strong>{new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(Number(medicine.price))}</strong>
        <small className={stockMayBeStale ? 'inventory-updated inventory-stale' : 'inventory-updated'}>{stockMayBeStale && 'Stock may be outdated · '}{hasValidUpdateTime ? `Updated ${updatedAt}` : 'Confirm stock with the pharmacy'}</small>
      </div>
      <div className="card-actions">
        <button type="button" onClick={() => onReserve(medicine)} disabled={busy}>Reserve one</button>
        <button className="secondary-button" type="button" onClick={() => setShowEnquiry((open) => !open)} disabled={busy}>Ask pharmacy</button>
        <button className="text-button" type="button" onClick={() => onReport(medicine)} disabled={busy}>Report listing</button>
      </div>
      {showEnquiry && (
        <form className="enquiry-form" onSubmit={(event) => { event.preventDefault(); onEnquire(medicine, message); setShowEnquiry(false) }}>
          <label>Message to pharmacy<textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} required /></label>
          <button type="submit" disabled={busy}>Send enquiry</button>
        </form>
      )}
    </article>
  )
}
