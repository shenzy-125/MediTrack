# MediTrack

Medicine availability and nearby pharmacy discovery.

## Project structure

- `frontend/` — React and Vite web application.
- `backend/` — Express API and PostgreSQL schema for users, pharmacies, medicines, inventory, enquiries, and reservations.
- `docker-compose.yml` — local PostgreSQL service.

## Run the frontend

```powershell
cd frontend
npm install
npm run dev
```

The development server prints its local URL in the terminal.

## Run the backend

Install Docker Desktop, then from the project root:

```powershell
docker compose up -d db
Copy-Item backend/.env.example backend/.env
cd backend
npm install
npm run db:setup
npm run dev
```

In a second terminal, start the frontend:

```powershell
cd frontend
npm run dev
```

Vite proxies `/api` requests to the backend on port 3001. Try `http://localhost:3001/api/health` or search with `http://localhost:5173/api/medicines?q=paracetamol`.

## Test the API in Postman

Import `backend/MediTrack.postman_collection.json` into Postman. The collection includes the health check, medicine search, pharmacy inventory, enquiry, and reservation requests. Set its `userId`, `pharmacyId`, and `medicineId` variables to IDs in your local database before sending write requests.

The demo inventory and database password in `docker-compose.yml` are for local development. Inventory updates and user IDs are not protected by authentication yet; keep this API on your local machine until authentication and pharmacy-owner authorization are added.
