# Security Review and Implementation Gaps

## 1. Confirmed findings

| Finding | Source evidence | Consequence |
|---|---|---|
| AI analysis API has no explicit user auth | `app/api/ai/analyze/route.ts` does not call `getCurrentUser()` | Unauthenticated callers can consume the proxy/inference capacity |
| Safe route API has no explicit user auth | `app/api/safe/route.ts` validates coordinates only | Route calculation is publicly callable |
| Server fetches caller-provided image string | `lib/server/image-embedding.ts` calls `fetch(image)` | Potential SSRF/unintended outbound requests |
| Client supplies analysis result | Report schema accepts `aiAnalysis` and repository persists it | Stored analysis is not guaranteed to originate from trusted inference |
| Client supplies embedding | `/api/reports` accepts 512 numeric values | Stored duplicate vector can be client-influenced |
| Storage bucket is unused by report creation | Repository writes `input.photo` to `photo_url` | Data URLs inflate database rows/API payloads; no object storage lifecycle |
| Bucket is public | Supplied DB audit: public bucket and public SELECT policy | Objects are publicly readable by URL |
| `roadId` filter is ignored | Route parses but does not forward it to service | Caller may believe filter applied when it was not |
| Data access is only partly layered | Several routes/pages directly query Supabase | Logic and access patterns are distributed |
| Error contracts vary | Shared helpers and direct `NextResponse` styles coexist | Different routes may return different error shapes |

## 2. Database permission observations

From supplied grants and RLS output:
- `reports`: anon SELECT; authenticated SELECT and INSERT; no authenticated UPDATE grant shown, despite own-row UPDATE policy.
- `profiles`: authenticated SELECT; no authenticated UPDATE grant shown, despite own-row UPDATE policy.
- `report_votes`: authenticated SELECT only; writes use `cast_report_vote()`.
- `reports` has public SELECT policy.
- Storage `report-images` is public; authenticated insert policy requires first folder segment to equal caller UID; no update/delete policies were returned.

A policy does not grant a table privilege. Re-query live permissions before changing them.

## 3. Image workflow

The browser compresses to JPEG data URL and sends it through the API. The repository writes that string into `photo_url`. The configured Storage bucket allows JPEG/PNG/WebP and has a 1 MiB limit, but no Storage upload call is present in report submission. A character-count threshold in the browser is not a direct guarantee of final binary size.

## 4. Duplicate detection trust boundary

The duplicate route returns a generated embedding to the browser. The browser sends it back to report creation, which accepts it. The server therefore does not independently guarantee that the stored vector corresponds to the submitted image. The server-side embedding helper fetches the supplied image string without destination restrictions.

## 5. Routing limitations

Campus routes use static GeoJSON graph. If either endpoint cannot be snapped to that graph, the service uses OSRM's `driving` profile. Hazard score is a heuristic using active reports within 35m, impact weight (1/2/3), status weight (open 1, in-progress 0.7), linear distance falloff, and route-length normalization. It is not a validated probability of danger.

## 6. Implemented capabilities

- Supabase Auth and profile lookup/creation trigger.
- Persistent reports and user report list.
- Admin dashboard backed by reports table.
- Voting through database RPC.
- Admin status update and duplicate merge/unmerge RPCs.
- Duplicate candidate search using category, recency, distance and CLIP similarity.
- YOLO detection and CLIP embedding FastAPI service.
- Static campus graph and report-based route hazard scoring.

## 7. Audit limitations

This is a source and supplied database-output audit. Production configuration, live Auth email behavior, deployed AI host, live Storage upload, and full end-to-end user journeys were not tested. Database output can become stale. Review migrations against current live schema before applying changes.
