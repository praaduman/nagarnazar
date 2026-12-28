# Current System Architecture

## 1. Overview

The application consists of three primary parts:

1. **Next.js application:** frontend pages, server components, API route handlers, auth integration and report logic.
2. **Supabase:** Auth, PostgreSQL, RLS and Storage.
3. **FastAPI AI service:** YOLO detection and CLIP image embeddings.

Campus road geometry is stored in `data/campus-roads.geojson`, not in PostgreSQL.

## 2. Technology stack

| Layer | Technology |
|---|---|
| Framework | Next.js `^15.5.0`, App Router |
| UI | React / React DOM `^19.0.0` |
| Language | TypeScript `^5.6.0` |
| Styling | CSS in `app/globals.css` |
| Mapping | Leaflet `^1.9.4`, React Leaflet `^5.0.0` |
| Auth | `@supabase/ssr`, `@supabase/supabase-js` |
| Database/storage | Supabase PostgreSQL / Storage |
| Validation | Zod `^3.25.0` |
| AI API | Python FastAPI |
| Detection | Ultralytics YOLO |
| Embeddings | Transformers `openai/clip-vit-base-patch32` |
| Route data | Static GeoJSON |
| External route fallback | Public OSRM `driving` profile |

`pg` is present as a dependency and `lib/db.ts` exists; its use in the active report flow was not established. There is no test script in `package.json`.

## 3. High-level data flow

```text
Browser / React UI
       |
       v
Next.js pages + App Router API routes
       |                 |
       v                 v
Supabase SSR client    FastAPI AI service
       |                 |
       +--> Auth         +--> YOLO /predict
       +--> PostgreSQL   +--> CLIP /embed
       +--> Storage* 

Next.js safe-route service --> static campus-roads.geojson
                            --> public OSRM fallback

* Storage bucket exists, but report submission currently does not upload images to it.
```

## 4. Authentication

`lib/supabase-middleware.ts` creates a Supabase server client from request cookies, calls `auth.getClaims()` and propagates cookie updates. `middleware.ts` applies this to application routes while excluding static assets and common image extensions.

`lib/server-auth.ts` exposes:
- `getCurrentUser()`: calls `auth.getUser()` and loads `full_name` and `role` from `profiles`.
- `requireUser()`: redirects unauthenticated page requests to `/login`.
- `requireRole(role)`: redirects users without the role to `/report`.

Roles are `student` and `admin`. The database signup trigger creates new profiles as `student`; it does not trust a role supplied in user metadata. Middleware session refresh does not replace route-level authorization. The AI analysis and safe-route API handlers do not explicitly authenticate users in the supplied source.

## 5. Report creation flow

```text
ReportForm
  -> browser compresses image to JPEG data URL
  -> POST /api/reports/duplicates
       -> authenticate
       -> generate CLIP embedding
       -> find same-category reports from last 30 days within 50m
       -> compute image/distance duplicate scores
       -> return candidates + embedding
  -> for pothole + image: POST /api/ai/analyze (multipart file)
  -> POST /api/reports
       -> authenticate + Zod validation
       -> report service + repository
       -> insert Supabase report row
```

Duplicate warnings are advisory; user can continue. The compressed image data URL is written directly to `photo_url`; there is no Storage upload in this flow. The browser sends AI analysis and embedding values back to report creation, and the API schema accepts them.

## 6. Other report flows

- `GET /api/reports`: repository reads non-merged reports, applies status/category filters, and attaches vote summaries via RPC.
- `GET /api/reports/[id]`: reads one report directly through Supabase.
- `POST /api/reports/[id]/vote`: calls `cast_report_vote` RPC.
- `PATCH /api/reports/[id]`: admin route calls `admin_update_report_status` RPC.
- Merge/unmerge routes call admin RPCs that independently check the admin role.
- `/my-reports` queries Supabase directly for the current user.
- `/dashboard` loads reports through the service/repository layer.

## 7. Safe route flow

`POST /api/safe` validates coordinates and calls `calculateSafeRoutes()`. The service reads active reports, loads the static campus graph and uses it when both endpoints can be snapped to the graph. If either endpoint is outside the graph's snap range, it calls the public OSRM `driving` endpoint. It scores route geometry using active reports within 35 metres and returns route distance, duration, hazard details, risk score and safety score.

## 8. Architecture boundaries

Supabase is the persistent source of truth for profiles, reports and votes. The report collection API uses a service/repository pattern, but several other routes and pages access Supabase directly. AI is a separate service and does not directly access Supabase. Storage is configured but not integrated into report creation. NestJS is not part of this source snapshot.
