# MediTrack API

Express and PostgreSQL API. The local server defaults to `http://[::1]:3002` to match the Vite development setup.

## Local setup

From the project root:

```powershell
docker compose up -d db
Copy-Item backend/.env.example backend/.env
```

Then from `backend/`:

```powershell
npm install
npm run db:setup
npm run dev
```

`db:setup` is idempotent and applies the schema additions, then seeds the demo pharmacy and medicine. Run it again after pulling schema changes.

## Main endpoints

- `POST /api/auth/register`, `POST /api/auth/login` — create an account or receive a signed session token.
- `GET /api/medicines?q=paracetamol&location=Mumbai&sort=price_asc` — verified pharmacies with stock, contact details, price, and update time.
- `GET /api/medicines/catalog` — medicine catalog for inventory management.
- `POST /api/enquiries`, `POST /api/reservations`, `POST /api/reports` — customer actions; send `Authorization: Bearer <token>`.
- `GET /api/pharmacies/mine`, `POST /api/pharmacies`, `PATCH /api/pharmacies/mine` — owner profile.
- `GET /api/pharmacies/mine/inventory`, `PUT /api/pharmacies/:id/inventory` — owner inventory; quantities can be set to zero to mark unavailable.
- `GET /api/enquiries` and `GET /api/reservations/owner` — owner request queues.
- `GET /api/pharmacies/admin/pending`, `PATCH /api/pharmacies/admin/:id/verification` — admin verification queue.
- `GET /api/admin/analytics`, `GET /api/admin/reports`, `PATCH /api/admin/reports/:id` — admin reports and platform activity.
- `POST /api/assistant/chat` — authenticated AI chat for admins, customers, and pharmacy owners. The backend supplies role-scoped platform context.
- `GET /api/health` — API and database status.

## AI assistant

The assistant supports Gemini (default model `gemini-3.8-flash`) and OpenAI. Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` in `backend/.env`, or set `AI_PROVIDER=openai` and `OPENAI_API_KEY`. Optional model overrides are `GEMINI_MODEL` and `OPENAI_MODEL`. Restart the backend after changing `.env`. Keep provider keys out of frontend files and source control. The assistant is designed for MediTrack product guidance and operational summaries; it does not provide diagnosis, treatment, or dosage guidance.

Protected write routes validate the signed-in role and derive the user ID from the token. Do not commit `.env` or use development credentials in production.
