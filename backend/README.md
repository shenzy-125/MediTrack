# MediTrack API

Express API backed by PostgreSQL. Start PostgreSQL from the project root with `docker compose up -d db`, copy `.env.example` to `.env`, then run `npm install`, `npm run db:setup`, and `npm run dev` from this folder.

## Data model

The initial schema has `users`, `pharmacies`, `medicines`, `inventory`, `enquiries`, and `reservations`. Passwords are stored in `users.password_hash`, never as plaintext. Inventory has one row per pharmacy and medicine. `location` is plain text for the first version; it can later become structured coordinates for distance search.

## Endpoints

- `GET /api/health` — API and database status.
- `GET /api/medicines?q=paracetamol&location=Mumbai` — medicines with positive stock and pharmacy details.
- `GET /api/pharmacies?location=Mumbai` — pharmacy directory.
- `GET /api/pharmacies/:id/inventory` — one pharmacy's inventory.
- `PUT /api/pharmacies/:id/inventory` — upsert stock; JSON body: `{ "items": [{ "medicineId": 1, "quantity": 10, "price": 25.5 }] }`.
- `POST /api/enquiries` — create an enquiry; body fields: `userId`, `pharmacyId`, `medicineId`, `message`.
- `POST /api/reservations` — reserve stock; body fields: `userId`, `pharmacyId`, `medicineId`, and optional `quantity` (defaults to 1). A successful reservation reduces available inventory in the same database transaction.

`db:setup` creates the schema and an example pharmacy with demo stock. The demo owner has a disabled password and cannot sign in. This API has no authentication or owner authorization yet, so keep it local and use only demo records until authentication is added.
