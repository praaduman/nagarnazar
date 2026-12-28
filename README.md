# NagarNazar

**A community-powered campus issue reporting, road intelligence, and safer navigation platform.**

NagarNazar is a web application developed for Ajeenkya D. Y. Patil University, Lohegaon, Pune. It gives students a structured way to report campus infrastructure issues with a category, impact level, description, photograph, and map location. Reports can be viewed on a shared map, tracked by status, and managed by administrators.

The project also explores two supporting capabilities:

- **AI-assisted image analysis:** a YOLO-based service analyses pothole images.
- **Duplicate assistance and SafeRoute:** CLIP image embeddings and geographic proximity help identify potentially similar reports, while a campus road graph and nearby unresolved reports are used to compare routes.

> **Project status:** NagarNazar is an academic project prototype. Its core reporting, map, administration, AI integration, and routing workflows have been developed, but security hardening, automated testing, operational monitoring, and validation of AI and route-risk accuracy remain important next steps. The route score is an estimate based on reports in the system, not a guarantee of safety.


## Application screenshots

### Road health map
The interactive campus map displays submitted reports and their locations.

![NagarNazar road health map](docs/screenshots/road-health-map.webp)

### SafeRoute planning
Users can select a starting point and destination, compare the suggested route, and review nearby reported hazards.

![NagarNazar SafeRoute recommendations](docs/screenshots/saferoute-recommendations.webp)

![NagarNazar SafeRoute displayed on the campus map](docs/screenshots/saferoute-map.webp)

### Issue reporting
Students can choose an issue category, set its impact, attach a photograph, and select the location on the map.

![NagarNazar issue reporting form](docs/screenshots/issue-reporting.webp)

### Report details and AI assessment
Report details include submitted evidence and the available AI-assisted pothole assessment.

![NagarNazar report details and AI assessment](docs/screenshots/report-ai-assessment.webp)

### Administration
The admin dashboard summarizes report statuses and categories and provides a worklist for report management.

![NagarNazar admin dashboard](docs/screenshots/admin-dashboard.webp)

![NagarNazar admin report review](docs/screenshots/admin-report-review.webp)

---

---

## Features

### 1. Issue reporting
- Submit reports in categories such as pothole, streetlight, waste, property, safety, and environment.
- Add a description, impact level, photograph, and latitude/longitude location.
- View submitted reports and their current status.

### 2. Map and report exploration
- View reports geographically on an interactive Leaflet map.
- Inspect report details, category, impact, status, and available image evidence.
- Use report information as an input to road-awareness and route features.

### 3. AI-assisted pothole analysis
- A separate Python FastAPI service hosts the image models.
- YOLO performs image-based pothole detection and returns model-derived analysis.
- AI output is intended to assist assessment; it does not measure physical pothole depth or replace human inspection.
- Pothole analysis is category-specific. Other report categories can be submitted without a pothole-analysis result.

### 4. Duplicate-report assistance
- CLIP converts an image into a 512-dimensional embedding.
- Candidate reports are narrowed using category, time, and geographic proximity.
- Visual similarity and distance are combined to suggest possible duplicates.
- A suggested match is not proof that two reports describe the same issue. Administrative review is used for merge decisions.

### 5. SafeRoute
- Uses the campus road network represented by GeoJSON.
- Builds a graph from road geometry and computes a path using Dijkstra's algorithm.
- Considers nearby unresolved reports as hazard signals when calculating a route-risk estimate.
- Displays route information such as distance, estimated travel time, and a relative safety score.
- The score depends on reports available in the system. An area with no reports is not necessarily hazard-free.

### 6. Administration
- Provides an administrative view of reports and their status.
- Supports report status management.
- Supports duplicate-report merge and unmerge operations through controlled database functions.

---

## Technology stack

| Area | Technology |
|---|---|
| Web application | Next.js 15 App Router |
| UI | React 19, TypeScript, Tailwind CSS |
| Interactive maps | Leaflet |
| Application API | Next.js Route Handlers |
| Validation | Zod |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Database access control | PostgreSQL Row Level Security (RLS) |
| File storage | Supabase Storage (`report-images` bucket) |
| AI API | Python, FastAPI, Uvicorn |
| Object detection | Ultralytics YOLO |
| Image embeddings | OpenAI CLIP (`openai/clip-vit-base-patch32`) |
| Campus road data | GeoJSON |

The Next.js application owns the product workflow, authentication, and database interactions. The FastAPI service is a separate inference service and does not need direct Supabase credentials.

---

## High-level architecture

```text
                     ┌─────────────────────────────┐
                     │        Browser / UI         │
                     │     Next.js + React         │
                     │  Report form, map, admin    │
                     └──────────────┬──────────────┘
                                    │ HTTP
                                    ▼
                     ┌─────────────────────────────┐
                     │      Next.js API layer      │
                     │ Auth, validation, services  │
                     └─────────┬───────────┬───────┘
                               │           │
                         database/auth    │ image inference
                               │           │
                               ▼           ▼
                  ┌─────────────────┐  ┌──────────────────┐
                  │    Supabase     │  │   FastAPI AI     │
                  │ Auth            │  │ YOLO /predict    │
                  │ PostgreSQL      │  │ CLIP /embed      │
                  │ Storage         │  └──────────────────┘
                  └─────────────────┘

                  Campus road GeoJSON
                  └── Used by the Next.js routing logic
```

### Main application flow

1. A user opens the report form and selects a category and impact level.
2. The user adds a description, optional photograph, and map location.
3. The frontend sends the report workflow to a Next.js API route.
4. The backend identifies the authenticated user and validates the request.
5. Where applicable, the backend calls FastAPI for image analysis or embedding generation.
6. The application checks for possible duplicate reports and persists report data through Supabase.
7. The report becomes available to map, report-list, and administrative views.
8. SafeRoute uses campus road geometry and nearby active reports to calculate route options and a relative hazard score.

---

## Database overview

The main application tables are:

| Table | Purpose |
|---|---|
| `profiles` | Application profile and role (`student` or `admin`) associated with a Supabase Auth user. |
| `reports` | Report category, description, coordinates, impact, photo reference, status, AI metadata, and duplicate relationship. |
| `report_votes` | A user's `exists` or `fixed` vote for a report. A composite key prevents more than one vote per user/report. |

The `reports` table stores latitude and longitude. The current schema does **not** contain a `road_id` foreign key; campus road geometry is maintained separately in the GeoJSON road dataset.

Database functions are used for controlled operations including voting, administrator status changes, and duplicate merge/unmerge. Row Level Security policies provide row-level access control. Remember that RLS policies work together with SQL privileges; a policy alone does not grant a database operation.

### Storage
The Supabase Storage bucket is named `report-images`. The audited configuration is public-read, accepts JPEG/PNG/WebP, and has a 1 MB object-size limit. Authenticated uploads are restricted to a folder beginning with the user's UID. Public-read means anyone possessing an image URL may be able to view that image; do not upload sensitive content.

---

## Running locally

### Prerequisites
- Node.js (use a current LTS release compatible with the project).
- npm.
- Python 3.10+ recommended for the AI service, subject to the installed model dependencies.
- A Supabase project with the required schema, functions, policies, and Storage bucket.
- The AI model file `ai-service/best.pt` for YOLO inference.

### 1. Clone and install the web application

```bash
git clone https://github.com/praaduman/nagarnazar.git
cd nagarnazar
npm install
```

Check out the intended development branch if you are continuing the current development work:

```bash
git checkout backend-development
```

### 2. Configure the Next.js environment

Create `.env.local` in the project root. Add the Supabase and application variables required by the current server/client configuration. The AI service settings should include:

```env
AI_SERVICE_URL=http://127.0.0.1:8000
AI_SERVICE_API_KEY=replace-with-a-long-random-secret
```

Add the required Supabase URL and keys using the variable names expected by the repository's Supabase client modules. Never commit `.env.local`, service-role keys, database passwords, or AI service secrets.

### 3. Set up the AI service

Open a second terminal:

```powershell
cd ai-service
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Place the required YOLO weights file at:

```text
ai-service/best.pt
```

The model weights are not included in the Git repository. Obtain them from the project owner or the authorised model source.

Set the same API key used by Next.js in the AI service terminal:

```powershell
$env:AI_SERVICE_API_KEY="the-same-secret-used-in-.env.local"
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

The AI service exposes:
- `GET /` — health check.
- `POST /predict` — YOLO image analysis.
- `POST /embed` — CLIP image embedding.

Keep this terminal running while using AI-dependent report features. If the service is not running or its API key is missing/mismatched, the Next.js server cannot call it. A `503` response from the AI service can indicate that `AI_SERVICE_API_KEY` is not configured in the FastAPI process.

### 4. Start the web application

In the project-root terminal:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 5. Verify the setup

- Confirm the home page and login page load.
- Sign in using a configured Supabase Auth account.
- Confirm the map and report list load.
- Submit a test report with a valid category and location.
- For a pothole image, confirm the AI service receives `/predict`.
- For duplicate assistance, confirm the AI service receives `/embed`.
- Confirm SafeRoute can calculate a route for points on the campus road network.
- Verify administrator-only actions using an account whose `profiles.role` is `admin`.

Do not assume the app is configured from the presence of `.env.local` alone. Both Next.js and FastAPI must be running, and their AI service keys must match.

---

## Important environment and security notes

- Keep Supabase service-role credentials on the server only.
- Keep `AI_SERVICE_API_KEY` out of browser-exposed variables. Do not prefix it with `NEXT_PUBLIC_`.
- Do not commit `.env`, `.env.local`, model weights, Python virtual environments, or `node_modules`.
- Validate image type and size on the server, not only in the browser.
- Do not trust AI analysis or image embeddings supplied by a browser client.
- Do not fetch arbitrary user-provided image URLs from the backend; pass validated image bytes or trusted storage references.
- Apply authentication and authorisation checks to every protected API route.
- Treat public Storage URLs as public content.
- Use HTTPS and managed secrets for deployed environments.

---

## Known limitations and next steps

NagarNazar is a project prototype. The following items should be addressed before production deployment:

1. **Image pipeline hardening:** ensure image validation, storage upload, AI inference, and report creation use a consistent server-controlled flow.
2. **AI endpoint protection:** verify authentication and authorisation at the Next.js API boundary and keep service credentials private.
3. **Graceful AI failure:** report submission should not become unavailable solely because optional AI inference is offline. Use a clear pending/unavailable state and retry strategy where appropriate.
4. **Automated testing:** add unit and integration tests for report validation, authentication, duplicate matching, voting, admin actions, route graph connectivity, and hazard scoring.
5. **AI evaluation:** measure pothole detection precision, recall, and F1 on a labelled test set. Evaluate duplicate matching separately.
6. **SafeRoute validation:** the risk score is heuristic and depends on the quality and coverage of submitted reports. Validate its weights and thresholds with real campus feedback.
7. **Road-segment association:** consider matching report coordinates to explicit road segments to support road-level analytics and maintenance workflows.
8. **Operational readiness:** add monitoring, structured logs, timeouts, rate limits, backups, deployment health checks, and load testing.
9. **API/service separation:** keep business logic in server-side service modules to make a future migration from Next.js API routes to NestJS easier.

---

## Repository structure

```text
nagarnazar/
├── app/                    # Next.js pages and API route handlers
│   └── api/                # Authentication, reports, AI, routing and admin APIs
├── components/             # Report form, maps, dashboards and UI components
├── lib/                    # Shared types, configuration and application logic
│   └── server/             # Server-only services, repositories and validators
├── ai-service/             # FastAPI application and model integration
│   ├── main.py
│   ├── requirements.txt
│   └── best.pt             # Local model weights; not committed
├── data/                   # Campus road GeoJSON and related data
├── docs/                   # Technical documentation, audit notes and screenshots
│   └── screenshots/        # README application screenshots
├── public/                 # Static assets
├── .env.example            # Example environment configuration, if maintained
└── package.json
```

Exact filenames may evolve as the backend is refactored. The source code and live Supabase configuration are the authoritative references.

---

## Project team

Developed as an academic project at **Ajeenkya D. Y. Patil University, School of Engineering**.

---

## Disclaimer

NagarNazar is an academic campus issue-reporting and route-awareness prototype. AI outputs are estimates based on image content, and route-risk scores are based on reports available in the application. Neither should be treated as a certified infrastructure inspection, emergency service, or guarantee of a safe route.
