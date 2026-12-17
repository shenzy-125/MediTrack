# MediTrack

Medicine availability and pharmacy discovery for customers, pharmacy owners, and administrators.

## Features

- Customer search by medicine and location, price sorting, pharmacy contact details, inventory update times, and a warning when stock data is older than 24 hours.
- Customer availability enquiries, stock reservations, and reports for incorrect listings.
- Pharmacy-owner profiles, verification status, medicine catalog, inventory management, enquiry queue, and reservation management.
- Admin pharmacy verification, listing report review, platform counts, inventory metrics, and daily reservation activity.
- Role-aware AI assistant for customer, pharmacy-owner, and admin workspaces (requires a Gemini or OpenAI API key in the backend environment).
- PostgreSQL storage, full-stack Docker Compose, GitHub Actions checks, and a Postman request collection.

## Run the whole app with Docker

Create `backend/.env` from the example if it does not already exist, and set your Gemini key there if you want the assistant enabled:

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```

From the project root, start the database, API, and web app together:

```powershell
docker compose up --build
```

Open `http://localhost:5173`. The API is also reachable at `http://localhost:3002`; the database is initialized automatically when the backend container starts. Stop any locally running frontend/backend first to free ports 5173 and 3002. Stop the Docker stack with `Ctrl+C`, or run `docker compose down` in another terminal. `docker compose down -v` also deletes the local database volume and its data.

## Run locally

Configure the backend environment once. Copy the example only if `backend/.env` does not already exist, then prepare the database and seed data:

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
cd backend
npm install
cd ..
docker compose up -d db
cd backend
npm run db:setup
```

In one terminal, run the API:

```powershell
cd backend
npm run dev
```

In another terminal, run the web app:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in its terminal. The local API uses port 3002 and the IPv6 loopback address. Vite proxies `/api` requests to it.

GitHub Actions runs the frontend linter/build and backend JavaScript syntax checks for pushes and pull requests.

## Account roles

- Register as **Customer** to search, enquire, reserve, and report a listing.
- Register as **Pharmacy owner** to submit a pharmacy for review and manage its inventory after sign-in.
- To make a local account an admin, first register it, then run from `backend/`:

  ```powershell
  npm run admin:promote -- your-email@example.com
  ```

  Sign out and back in to refresh the account role in its session.

Pharmacy listings appear in customer search after an administrator verifies the pharmacy. The demo pharmacy is marked verified by the seed script.

## Postman

Import the requests under `postman/collections/MediTrack API` and use the `postman/globals/workspace.globals.yaml` values (`baseUrl` defaults to `http://localhost:3002`). Register or sign in to get a token, set the `token` global, then send protected requests. Enquiry and reservation bodies do not accept a `userId`; the API gets it from the token.

`backend/.env` and the local database credentials are for development. Do not commit `.env` or reuse its secrets in production.

## AI assistant setup

The assistant supports Gemini by default (`gemini-3.8-flash`). Add `GEMINI_API_KEY=your-key` to `backend/.env` and restart the backend. To use another supported Gemini model, change `GEMINI_MODEL`. To use OpenAI instead, set `AI_PROVIDER=openai` and `OPENAI_API_KEY=your-key`. Provider keys stay on the backend and must not be placed in frontend files. The assistant responds with role-scoped MediTrack context and does not provide medical diagnosis or treatment advice.
