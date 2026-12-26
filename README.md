
# TravelMate AI



An AI-powered personal travel planning assistant that creates personalized itineraries, manages travel budgets, provides destination intelligence, and enables conversational itinerary modifications.



**Live Demo:** https://travelmate-ai-iota.vercel.app



## Key Features



\- **AI Trip Planner:** Personalized day-by-day itineraries based on destination, budget, dates, interests and travel preferences.

\- **AI Concierge:** Context-aware travel assistance with user-approved itinerary modifications.

\- **Smart Budget:** Estimated expenses, actual expense tracking, category-wise analysis and overspending alerts.

\- **Destination Explorer:** Curated destinations with destination-specific images, weather and travel information.

\- **Interactive Maps:** Day-wise attraction markers with geographical validation and unresolved-location handling.

\- **Weather Intelligence:** Live weather and available trip-date forecasts.

\- **Personalized Profiles:** Saved travel preferences and planning defaults.

\- **Cloud Trip Storage:** Secure account-based itinerary and expense management.

\- **Responsive Interface:** Mobile bottom navigation and desktop workspace.



## Technology Stack



| Layer | Technologies |

|---|---|

| Frontend | React 19, Vite, Tailwind CSS |

| Backend | Node.js, Express.js |

| Artificial Intelligence | Google Gemini 2.5 Flash, Google GenAI SDK |

| Database | Supabase, PostgreSQL |

| Authentication | Supabase Auth |

| Maps | Leaflet, React Leaflet, OpenStreetMap |

| Weather | Open-Meteo |

| Geocoding | Open-Meteo, Nominatim |

| Visualization | Recharts |

| Destination Media | Wikipedia, Wikimedia Commons |

| UI Design | Google Stitch, Lucide React |

| Deployment | Vercel, Render |

| Version Control | Git, GitHub |



## System Architecture



```mermaid

flowchart TD

&#x20;   U\[User] --> F\[React Frontend - Vercel]

&#x20;   F --> B\[Express API - Render]

&#x20;   B --> G\[Google Gemini API]

&#x20;   F --> S\[Supabase Auth and PostgreSQL]

&#x20;   B --> S

&#x20;   F --> W\[Open-Meteo]

&#x20;   F --> M\[OpenStreetMap and Nominatim]

&#x20;   F --> I\[Wikipedia and Wikimedia]

```



## AI Concierge Workflow



1\. User submits a travel-related request.

2\. Relevant itinerary, preferences and budget context is prepared.

3\. Gemini generates a response or structured modification proposal.

4\. The user reviews and approves the proposed change.

5\. The application validates the proposal and recalculates estimated costs.

6\. Saved itinerary changes are persisted while preserving actual expenses.



The AI does not automatically modify itineraries without user approval.



## Project Structure



```text

TravelMate-AI/

â”œâ”€â”€ frontend/

â”‚   â”œâ”€â”€ src/

â”‚   â”œâ”€â”€ package.json

â”‚   â””â”€â”€ vercel.json

â”œâ”€â”€ backend/

â”‚   â”œâ”€â”€ src/

â”‚   â”œâ”€â”€ tests/

â”‚   â””â”€â”€ package.json

â”œâ”€â”€ supabase/

â”‚   â””â”€â”€ migrations/

â”œâ”€â”€ design-references/

â”œâ”€â”€ render.yaml

â””â”€â”€ README.md

```



## Getting Started



### Prerequisites



\- Node.js 20.19 or newer, using a compatible supported LTS release

\- npm

\- Google Gemini API key

\- Supabase project



### Installation



```bash

git clone https://github.com/Arihant029/TravelMate-AI.git

cd TravelMate-AI

```



Repository access is required if the repository is private.



### Backend Setup



```bash

cd backend

npm ci

```



Create a `.env` file inside the backend directory:



```env

PORT=5000

NODE\_ENV=development

CORS\_ORIGIN=http://localhost:5173

GEMINI\_API\_KEY=your\_gemini\_api\_key

GEMINI\_MODEL=gemini-2.5-flash

GEMINI\_TIMEOUT\_MS=120000

SUPABASE\_URL=your\_supabase\_url

SUPABASE\_ANON\_KEY=your\_supabase\_anon\_key

```



Start the backend:



```bash

npm start

```



### Frontend Setup



Open a separate terminal:



```bash

cd frontend

npm ci

```



Create a `.env` file inside the frontend directory:



```env

VITE\_API\_BASE\_URL=http://localhost:5000

VITE\_SUPABASE\_URL=your\_supabase\_url

VITE\_SUPABASE\_ANON\_KEY=your\_supabase\_anon\_key

```



Start the frontend:



```bash

npm run dev

```



Visit http://localhost:5173.



### Database Setup



Execute the SQL migrations in the Supabase SQL Editor in this order:



1\. `001\_create\_trips\_table.sql`

2\. `002\_create\_profiles\_table.sql`

3\. `003\_create\_expenses\_table.sql`



Configure Supabase Authentication and the appropriate redirect URLs.



## Security



\- Supabase authentication and account-scoped data access.

\- PostgreSQL Row Level Security.

\- Server-side API key management.

\- Request validation and payload size limits.

\- Helmet security middleware.

\- CORS origin restrictions.

\- Guest and authenticated API rate limits.

\- Explicit approval for AI-generated itinerary modifications.

\- Stale proposal and duplicate activity validation.



## Testing



Frontend:



```bash

cd frontend

npm run lint

node --test

npm run build

```



Backend:



```bash

cd backend

npm test

```



Latest recorded verification:



\- Frontend: 31 automated tests passed.

\- Backend: 29 automated tests passed.

\- Frontend lint: zero errors and warnings.

\- Production build: successful.



## Deployment



| Service | Platform |

|---|---|

| Frontend | Vercel |

| Backend | Render |

| Database and Authentication | Supabase |



## Known Limitations



\- AI-generated travel costs are estimates, not guaranteed prices.

\- Some attractions may remain unresolved by geocoding services.

\- Map connections are indicative, not turn-by-turn navigation.

\- Weather forecasts depend on the available forecast window.

\- Free-tier backend hosting may introduce cold-start delays.

\- In-memory API rate limits are not distributed.

\- Geocoding requires application-wide rate-limit improvements before wider public use.

\- Live flight, hotel and transportation bookings are not supported.



## Future Improvements



\- Improved point-of-interest resolution.

\- Live accommodation and transportation integrations.

\- Multi-city itinerary optimization.

\- Exportable travel itineraries.

\- Collaborative trip planning.

\- Distributed rate limiting and improved observability.



## Author



**Arihant Sharma**



Computer Science Engineering Student | AI and Full-Stack Development



GitHub: https://github.com/Arihant029



\---



Built as an AI-powered full-stack travel planning portfolio project.



## Application Screenshots

### Homepage
![Homepage](docs/screenshots/homepage.png)

### Explore Destinations
![Explore](docs/screenshots/explore.png)

### AI Trip Planner
![Planner](docs/screenshots/planner.png)

### Generated Itinerary
![Itinerary](docs/screenshots/itinerary.png)

### Smart Budget
![Budget](docs/screenshots/budget.png)

### AI Concierge
![Concierge](docs/screenshots/concierge.png)

### Interactive Map
![Map](docs/screenshots/map.png)

### My Trips
![My Trips](docs/screenshots/trips.png)



## Phase 18: Live Travel & Road Routing Safeguards

- **Feature Flags (Default Off):**
  - `ENABLE_LIVE_TRAVEL=false` (backend) and `VITE_ENABLE_LIVE_TRAVEL=false` (frontend) gate RouteAnyDay live flight and hotel searches.
  - `VITE_ENABLE_PUBLIC_OSRM=false` (frontend) gates public OSRM (`router.project-osrm.org`) road distance and duration lookups for Bus and Cab tabs.
- **Estimated Fallbacks:** When live services are disabled, rate-limited, or quota-exhausted (`ROUTEANYDAY_DAILY_QUOTA=25`), TravelMate AI automatically falls back to deterministic estimated fares and Haversine distances, clearly labeled as `Estimated`.
- **Provider Attribution & Limitations:** Live flight and hotel quotes are powered by RouteAnyDay (`routeanyday.com`) with `Live` / `Cached` freshness badges and external booking links. Road routing is powered by OSRM (OpenStreetMap). Indian trains, buses, and cabs use deterministic class-based estimates with official external booking links (IRCTC, redBus, Savaari).
