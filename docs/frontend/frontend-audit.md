# Frontend Audit

## 1. Pages

| Route | Purpose | Data/auth path |
|---|---|---|
| `/` | Landing page | Product overview/navigation |
| `/map` | Campus map | Map exploration |
| `/report` | Submit issue | `ReportForm`, auth context and API routes |
| `/my-reports` | User's submissions | Requires user; direct Supabase query filtered by `user_id` |
| `/dashboard` | Admin worklist | Requires admin; report service/repository |
| `/login` | Login | Supabase Auth |
| `/signup` | Registration | `/api/auth/signup` |

## 2. Main components

| Component | Responsibility |
|---|---|
| `AuthProvider.tsx` | Client auth context/session state |
| `Navbar.tsx` | Navigation and auth-aware UI |
| `ReportForm.tsx` | Form, map point, image compression, duplicate check, AI call and submission |
| `CampusMap.tsx` | Leaflet campus map and report/road visualization |
| `MapExplorer.tsx` | Map exploration and route interaction |
| `ReportsTable.tsx` | Admin worklist and management actions |
| `LoginForm.tsx` / `SignupForm.tsx` | Authentication forms |
| `StatusPill.tsx` | Status display |
| `PageHead.tsx` / `Footer.tsx` | Shared page layout elements |

## 3. Report form workflow

`components/ReportForm.tsx` defaults to category `pothole` and impact `moderate`. The user enters notes, selects an image and chooses a map location or browser geolocation. The image is resized in the browser using `createImageBitmap` and canvas, encoded as JPEG data URL, and kept with the original `File`.

On submit:
1. Calls `POST /api/reports/duplicates` unless duplicate check is explicitly skipped.
2. Stores returned embedding in client state.
3. Displays candidate duplicates if found; user may continue anyway.
4. For pothole + image, sends original file as multipart form data to `/api/ai/analyze`.
5. Sends category, impact, notes, coordinates, photo data URL, AI analysis and embedding to `/api/reports`.
6. Clears the form and reloads reports after success.

No direct Storage upload occurs in this flow.

## 4. Maps

Leaflet/React Leaflet are used. `lib/config.ts` defines Ajeenkya DY Patil University campus label, map center `[18.621, 73.9118]`, zoom 17 and CARTO dark basemap with OpenStreetMap/CARTO attribution. Road geometry comes from static `data/campus-roads.geojson` and is used by the server-side graph service.

## 5. My Reports and Dashboard

`/my-reports` calls `requireUser()`, directly selects report fields (including `ai_analysis`) from `reports`, filters by the current user's ID and sorts newest first. It renders report category, description, status and AI detection details.

`/dashboard` calls `requireRole('admin')`, loads reports through `fetchAllReportsForAdmin()`, calculates status counts and category counts, then renders `ReportsTable`.

These pages use different data-access paths: direct Supabase query for My Reports, service/repository for Dashboard.

## 6. Types and client helpers

`lib/types.ts` defines categories `pothole`, `streetlight`, `waste`, `property`, `safety`, `environment`; statuses `open`, `in_progress`, `resolved`; impacts `minor`, `moderate`, `severe`; votes `exists`, `fixed`; roles `student`, `admin`. `lib/types/report.ts` defines database report and AI response shapes.

`lib/client.ts` contains the API helper and `useReports()` polling hook (20-second interval). Browser Supabase client is in `lib/supabase.ts`; server client is in `lib/supabase-server.ts`.
