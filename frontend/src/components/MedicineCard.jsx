export default function MedicineCard({ medicine }) {
  const updatedAt = medicine.updated_at
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(medicine.updated_at))
    : 'Update time unavailable'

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
      {medicine.manufacturer && <p>Manufacturer: {medicine.manufacturer}</p>}
      <div className="card-footer">
        <strong>{new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(Number(medicine.price))}</strong>
        <small>Updated {updatedAt}</small>
      </div>
    </article>
  )
}
