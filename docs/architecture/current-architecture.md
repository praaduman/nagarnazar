# NagarNazar – Current System Architecture

## 1. Overview

NagarNazar is a map-based civic infrastructure reporting and monitoring application designed to help users report road and campus infrastructure problems, view existing reports, and support administrative monitoring.

The application uses Next.js as both its frontend framework and primary backend. Supabase provides authentication, PostgreSQL database services, and photo storage. A separate Python FastAPI service provides AI-based road defect analysis using a YOLO model.

The backend is being organized into a layered architecture to separate API handling, business logic, and database operations. This also makes a future migration to NestJS easier.

The current implementation is a hybrid system: core reporting functionality has been migrated toward Supabase, while some older application modules and data structures remain.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend framework | Next.js 15 |
| UI library | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Mapping | Leaflet, React Leaflet |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| File storage | Supabase Storage |
| Backend API | Next.js App Router API Routes |
| Backend architecture | Routes → Services → Repositories |
| Validation | Zod |
| AI service | Python, FastAPI, Ultralytics YOLO |
| Image processing | Python imaging libraries used by the AI service |
| Map tiles | CARTO |
| Icons | Lucide React |

## 3. High-Level Architecture

```text
                         USER
                          |
                          v
                  NEXT.JS APPLICATION
                          |
             +------------+------------+
             |                         |
             v                         v
       FRONTEND UI              NEXT.JS API ROUTES
             |                         |
             |                +--------+--------+
             |                |        |        |
             |                v        v        v
             |             Auth    Reports   Other APIs
             |                         |
             |                         v
             |                  SERVICE LAYER
             |                         |
             |                         v
             |                 REPOSITORY LAYER
             |                         |
             |                         v
             |                  SUPABASE CLIENT
             |                         |
             |              +----------+----------+
             |              |          |          |
             |              v          v          v
             |          PostgreSQL   Storage    Supabase
             |          Database     Photos      Auth
             |
             +-----------> MAP / REPORT UI

                         AI ANALYSIS
                              |
                              v
                      NEXT.JS AI API PROXY
                              |
                              v
                       FASTAPI SERVICE
                              |
                              v
                         YOLO MODEL
                              |
                              v
                      ANALYSIS RESPONSE
                              |
                              v
                       REPORT RECORD
```

The AI service is a separate application and must be hosted independently from the Next.js application for production use.

## 4. Frontend Architecture

The frontend uses the Next.js App Router with React and TypeScript.

Main application pages include:

- `/` – Landing page
- `/map` – Interactive campus map
- `/report` – Submit infrastructure reports
- `/my-reports` – View reports submitted by the current user
- `/dashboard` – Administrative dashboard
- `/login` – User login
- `/signup` – User registration

Reusable components handle report submission, authentication, maps, report visualization, administrative interfaces, and route visualization.

The map interface uses Leaflet and React Leaflet.

## 5. Authentication Architecture

Supabase Auth handles user registration, login, and session management.

The authentication flow:

1. User submits registration details.
2. Next.js signup API communicates with Supabase Auth.
3. Supabase creates the authentication account.
4. A database trigger named `on_auth_user_created` executes `handle_new_user()`.
5. The trigger creates the corresponding user profile.
6. Login uses Supabase authentication.
7. Server-side authentication helpers retrieve the current authenticated user.
8. Supabase middleware handles session refresh.
9. Server-side authorization helpers are used to protect authenticated operations.

The application uses `student` and `admin` roles.

## 6. Backend Architecture

The backend primarily uses Next.js API Route Handlers.

The reporting backend follows a layered structure:

### API Layer

Responsible for:
- Receiving HTTP requests.
- Reading request parameters and request bodies.
- Authentication checks.
- Input validation.
- Returning HTTP responses.

Example:
`app/api/reports/route.ts`

### Service Layer

Responsible for:
- Application business logic.
- Coordinating repository operations.
- Processing report-related operations.

Example:
`lib/server/services/report-service.ts`

### Repository Layer

Responsible for:
- Communicating with Supabase.
- Reading and writing database records.
- Executing database functions.

Example:
`lib/server/repositories/report-repository.ts`

The report submission flow is:

```text
POST /api/reports
       |
       v
Authentication Check
       |
       v
Zod Validation
       |
       v
Report Service
       |
       v
Report Repository
       |
       v
Supabase PostgreSQL
       |
       v
Created Report Response
```

This structure is intended to keep business logic independent of the HTTP layer and database implementation.

## 7. Database Architecture

Supabase PostgreSQL is the primary persistent database for the migrated reporting backend.

### Current database tables

**profiles**

Stores application user profile information associated with Supabase Auth accounts.

**reports**

Stores infrastructure reports.

Known columns:

- `id`
- `user_id`
- `category`
- `description`
- `lat`
- `lng`
- `impact`
- `photo_url`
- `status`
- `created_at`
- `updated_at`
- `ai_analysis`

**report_votes**

Stores user votes and confirmations associated with reports.

### Database Functions and Triggers

The database includes:

- `handle_new_user()` – Creates a profile after user registration.
- `on_auth_user_created` – Trigger on Supabase Auth user creation.
- `get_report_vote_summary` – Retrieves report voting summaries.

Database functions are used to centralize selected database operations.

## 8. Photo Storage Architecture

Report photographs are uploaded to Supabase Storage.

The general flow:

1. User selects a photograph.
2. The application uploads the photograph to Supabase Storage.
3. The resulting photo URL is passed into the report submission flow.
4. The URL is stored in the `photo_url` column of the reports table.
5. The application retrieves the photograph using its stored URL.

The database stores the image reference rather than the image binary itself.

## 9. AI Road Defect Analysis

NagarNazar has a separate AI inference service built using Python and FastAPI.

The service uses a YOLO model trained to identify road defects.

### Detected classes

- `linear_crack`
- `alligator_crack`
- `pothole`

### AI processing flow

```text
Report Photograph
       |
       v
Next.js AI API Proxy
       |
       v
FastAPI /predict
       |
       v
YOLO Model Inference
       |
       v
Detection Processing
       |
       v
Severity Calculation
       |
       v
JSON Response
       |
       v
Next.js Report Submission
       |
       v
ai_analysis JSONB
```

The analysis response includes:

- Detected defect classes.
- Confidence scores.
- Bounding box coordinates.
- Individual detection area ratios.
- Total detected area ratio.
- Estimated severity.
- Image dimensions.

The severity calculation currently uses detected defect area ratios.

### Deployment status

The Next.js application has been connected to Vercel.

The FastAPI service is a separate deployment requirement. Its model weights and Python dependencies must be available in the AI hosting environment.

The local AI service should not be assumed to be available in Vercel production until a publicly accessible production endpoint is configured.

## 10. Road Health and Routing

The application contains earlier road-health and routing modules.

The planned road health calculation considers:

- Defect category.
- Severity.
- Report age.
- User confirmations.
- Report status.
- Road exposure.

The routing implementation uses a static campus road graph and Dijkstra's algorithm to calculate fastest and safer routes.

However, the integration of road-health calculations and routing with the current Supabase-backed reporting data is not yet established as a fully persistent, production-ready workflow.

Legacy in-memory data structures should be treated separately from the current Supabase reporting backend.

## 11. Current Architectural Limitations and Pending Features

### Backend

- Some older modules still use legacy in-memory data structures.
- Not every application feature has been migrated to the new repository architecture.
- The old database connection module requires a separate cleanup review.
- The backend currently runs within Next.js rather than a separate NestJS application.

### AI

- The FastAPI service re Model weights must be available in the hosting environment.
- The production AI endpquires independent production hosting.
-oint must be configured in the Next.js application.

### Duplicate Detection

Duplicate detection is not currently implemented.

The planned functionality includes:

- Geographical distance calculation between reports.
- Image similarity comparison.
- Identification of