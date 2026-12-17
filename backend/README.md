# TravelMate AI — Backend

Node.js + Express backend powering Gemini AI structured travel itinerary generation.

## Setup

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```

2. Create `backend/.env` from `.env.example` and add your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Update `GEMINI_API_KEY` in `backend/.env` (never commit `.env`).
   Default model: `GEMINI_MODEL=gemini-3.8-flash` (supported on the free tier).

3. Start the backend server:
   ```bash
   npm run dev
   ```
   The API listens on `http://localhost:5000` by default.

## Endpoints

- `GET /api/health` — Server status, configured model, and whether `GEMINI_API_KEY` is set.
- `POST /api/trips/generate` — Validates trip parameters and returns a structured JSON itinerary from Gemini.

## Tests

```bash
npm test
```
