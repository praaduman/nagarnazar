# Backend and API Audit

## 1. Structure

The backend uses Next.js App Router handlers. The report collection route uses `app/api/reports/route.ts` → `lib/server/services/report-service.ts` → `lib/server/repositories/report-repository.ts`, with Zod schemas in `lib/server/validators/report-validator.ts`. Other routes still call Supabase directly, so layering is partial rather than universal.

## 2. API inventory

| Method | Endpoint | Auth in route | Responsibility |
|---|---|---|---|
| GET | `/api/reports` | No explicit login | List non-merged reports; status/category filters; vote summaries |
| POST | `/api/reports` | Required | Validate and create report |
| GET | `/api/reports/[id]` | No explicit login | Read one report |
| PATCH | `/api/reports/[id]` | Required, admin | Update status through RPC |
| POST | `/api/reports/[id]/vote` | Required | Vote through RPC |
| POST | `/api/reports/[id]/merge` | Admin route check + DB RPC | Merge duplicate report |
| POST | `/api/reports/[id]/unmerge` | Admin route check + DB RPC | Undo duplicate relationship |
| POST | `/api/reports/duplicates` | Required | Find and score nearby possible duplicates |
| POST | `/api/ai/analyze` | No explicit user check | Proxy image to FastAPI YOLO endpoint |
| POST | `/api/auth/signup` | Public signup | Validate college email/password and call Supabase Auth |
| POST | `/api/safe` | No explicit user check | Calculate and score routes |

## 3. Collection endpoints

### GET `/api/reports`

Zod parses `status`, `category` and `roadId`. Only `status` and `category` are passed to `fetchReports`; `roadId` is currently ignored. The repository filters `duplicate_of IS NULL`, orders newest first and attaches `confirmations`, `fixed_votes` and `my_vote` using `get_report_vote_summary`.

### POST `/api/reports`

Requires `getCurrentUser()`. Validates category, description (max 500 chars), coordinates, impact, optional photo string, optional AI analysis and optional 512-value finite embedding. Calls `submitReport()` and returns HTTP 201 with `{ report, potentialDuplicates }`.

The repository inserts `user_id`, category, description, lat/lng, impact, `photo_url`, `ai_analysis` and `image_embedding`. `photo_url` receives the photo string directly. The route accepts the browser-supplied embedding and AI analysis.

## 4. Single report and status

`GET /api/reports/[id]` uses Supabase `.select('*')` and returns `{report}` or 404. Public read behavior is consistent with the database's public SELECT policy.

`PATCH /api/reports/[id]` requires a current user with `role === 'admin'`. It accepts status `open | in_progress | resolved`, calls `admin_update_report_status(report_id, new_status)`, then reads and returns the updated row.

## 5. Voting

`POST /api/reports/[id]/vote` requires login and accepts `exists` or `fixed`. It calls `cast_report_vote(p_report_id, p_vote)` and returns `{success, voteResult}`. Database function enforces authentication, validates vote, locks report, rejects resolved reports, upserts the user's vote and returns counts/current vote.

## 6. Duplicate detection

`POST /api/reports/duplicates` requires login and accepts latitude, longitude, category and optional photo string (max 650,000 characters).

Candidate query selects same-category, non-merged reports created within 30 days, first using coordinate bounds and then Haversine distance (default radius 50m). Scores:

- Location score = `max(0, 100 * (1 - distance_meters / 50))`.
- When both embeddings exist: `65% image similarity + 35% location score`.
- When image similarity is unavailable: location score alone.

If a candidate has no embedding but has `photo_url`, the route tries to generate and save one. Response contains candidate metadata and the incoming embedding.

## 7. Merge/unmerge

`POST /api/reports/[id]/merge` accepts a `primaryId` UUID and invokes `admin_merge_reports` with the path report as duplicate. `POST /api/reports/[id]/unmerge` invokes `admin_unmerge_report` for the path ID. Database functions independently enforce admin role.

## 8. AI analysis

`POST /api/ai/analyze` expects multipart field `file`, calls `analyzeRoadImage()` in `lib/ai.ts`, and proxies to FastAPI `/predict`. The route has no explicit `getCurrentUser()` check.

## 9. Signup

`POST /api/auth/signup` requires email, password and full name; normalizes email; restricts email to `@adypu.edu.in`; requires password length >= 8; then calls `supabase.auth.signUp` and passes `full_name` metadata. The Auth trigger creates the profile with role `student`.

## 10. Safe routing

`POST /api/safe` accepts `{start:{lat,lng}, destination:{lat,lng}}`, validates coordinate bounds and returns `calculateSafeRoutes()`. No explicit user authentication check is present.

## 11. Service/repository responsibilities

`report-service.ts` fetches reports, generates or accepts an embedding, finds potential duplicates and creates a report. `report-repository.ts` performs Supabase reads/writes, vector serialization, vote summary RPC, nearby candidate search, embedding updates and admin report listing. `getAllReportsForAdmin()` removes `image_embedding` before returning records.

## 12. Backend limitations

- `roadId` is accepted but ignored.
- AI analysis and safe-route routes have no explicit app-user auth.
- Server-side image embedding fetches the supplied photo string.
- Report create accepts client-supplied AI analysis and embeddings.
- Storage upload is not integrated; photo string is stored in `photo_url`.
- Several routes/pages bypass service/repository layers.
- Error handling is split between shared `handle/json/readJson` helpers and direct `NextResponse` implementations.
- No test script is defined in `package.json`.
