# MediTrack

Medicine availability and pharmacy discovery for customers, pharmacy owners, and administrators.

## Features

- Customer search by medicine and location, price sorting, pharmacy contact details, and inventory update times.
- Customer availability enquiries, stock reservations, and reports for incorrect listings.
- Pharmacy-owner profiles, verification status, medicine catalog, inventory management, enquiry queue, and reservation management.
- Admin pharmacy verification, listing report review, platform counts, inventory metrics, and daily reservation activity.
- Role-aware AI assistant for customer, pharmacy-owner, and admin workspaces (requires a Gemini or OpenAI API key in the backend environment).
- PostgreSQL storage, Docker Compose for local database service, and a Postman request collection.

## Run locally

Start PostgreSQL from the project root:

```powershell
docker compose up -d db
```

Configure and prepare the backend once:

```powershell
Copy-Item backend/.env.example backend/.env
cd backend
npm install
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
