# NagarNazar – Backend Audit

## 1. Overview

The current backend is implemented using Next.js API Routes and server-side helper modules.

Supabase is used for authentication and selected database operations. Several older application features still depend on a custom in-memory store.

## 2. API Route Inventory

| Method | Endpoint | Current Responsibility |
|---|---|---|
| POST | `/api/auth/signup` | Register a user through Supabase Auth |
| GET | `/api/reports` | Retrieve reports from Supabase |
| POST | `/api/reports` | Create a report in Supabase |
| GET | `/api/reports/[id]` | Retrieve an individual report |
| PATCH | `/api/reports/[id]` | Update report status through an admin RPC |
| GET | `/api/reports/[id]/photo` | Retrieve a photo from the in-memory store |
| POST | `/api/reports/[id]/vote` | Cast a vote through the in-memory store |
| GET | `/api/roads` | Retrieve road data from the in-memory store |
| GET | `/api/saferoute` | Calculate fastest and safer routes |
| GET | `/api/stats` | Retrieve dashboard statistics |

## 3. Authentication

### Registration

`POST /api/auth/signup`

- Validates the user's registration details.
- Requires an `@adypu.edu.in` email address.
- Enforces a minimum password length of eight characters.
- Normalizes the email address.
- Uses Supabase Auth to create the account.
- Sends the user's full name as metadata.

The database trigger creates a corresponding profile with the default `student` role.

### Login

Login is handled directly through Supabase Auth using `signInWithPassword()` in the frontend.

### Session Management

`AuthProvider`:

- Retrieves the authenticated user.
- Fetches the user's profile and role.
- Listens for authentication state changes.
- Handles logout through Supabase Auth.

### Middleware

The middleware uses a Supabase server client to refresh sessions and retrieve authentication claims.

### Authorization

`server-auth.ts` provides helpers for retrieving the current user and enforcing role-based access.

The administrative dashboard requires the `admin` role.

## 4. Supabase Integration

The server-side Supabase client uses `@supabase/ssr` and Next.js cookies.

The middleware propagates session cookies when authentication tokens are refreshed.

The application uses Supabase Auth and database operations through different server-side and client-side paths.

## 5. Report Management

### Report Retrieval

`GET /api/reports` queries the Supabase reports table.

It supports status and category filtering. A road ID filter is accepted but is not applied to the database query.

The endpoint returns raw database records rather than the complete `ReportView` structure expected by several frontend components.

### Report Creation

`POST /api/reports`:

- Requires authentication.
- Validates report fields.
- Inserts report information into Supabase.

The current route does not implement:

- Road association.
- Duplicate report merging.
- AI image detection.
- Supabase Storage upload.
- Complete frontend response transformation.

The audited table grants also indicate that the required INSERT permission may be missing for the authenticated role.

### Report Status Updates

`PATCH /api/reports/[id]`:

- Checks administrative authorization.
- Calls `admin_update_report_status()`.
- Uses database-side authorization as an additional protection.

### Voting

The database contains a `cast_report_vote()` RPC, but the current voting API route uses the legacy in-memory voting function instead.

This means the database voting function is not integrated into the current frontend workflow.

### Photo Retrieval

The photo endpoint retrieves data from the in-memory store rather than Supabase Storage.

## 6. Road and Routing Services

### Roads

`GET /api/roads` retrieves road information from the in-memory store.

Road geometry is based on static campus data.

### SafeRoute

`GET /api/saferoute` uses:

- A predefined campus road graph.
- Dijkstra's shortest-path algorithm.
- Road-health scores.
- Walking and ride speed assumptions.
- A safety penalty for lower-quality roads.

It returns fastest and safer route results.

The algorithm is implemented, but its road-health inputs are not connected to persistent Supabase data.

### Statistics

`GET /api/stats` calculates report counts, category breakdowns, and average road health using the in-memory store.

## 7. Shared Backend Utilities

| File | Responsibility |
|---|---|
| `lib/server-auth.ts` | User retrieval and role enforcement |
| `lib/supabase-server.ts` | Server-side Supabase client |
| `lib/supabase-middleware.ts` | Session refresh and claims retrieval |
| `lib/http.ts` | JSON responses and error handling |
| `lib/store.ts` | Legacy in-memory application data |
| `lib/client.ts` | Frontend API requests and campus data polling |
| `lib/graph.ts` | Graph routing algorithms |
| `lib/drqi.ts` | Road-health scoring |
| `lib/geo.ts` | Geographic calculations |

## 8. Error Handling and Validation

The shared HTTP helper handles application errors, validation errors, malformed JSON, and unexpected server errors.

Zod is used for request validation in the API layer.

However, error handling is not completely consistent across all frontend authentication and data-fetching operations.

For example, `AuthProvider.refresh()` does not provide an explicit error state or catch rejected requests.

## 9. Backend Audit Findings

### Implemented

- Supabase signup.
- Supabase login and session management.
- Role-based server-side access checks.
- Supabase report retrieval.
- Supabase report creation route.
- Admin status update RPC integration.
- Static road graph and route calculation.
- DRQI scoring algorithm.

### Partially implemented

- Report creation and persistence.
- Report retrieval and frontend data mapping.
- Voting.
- Photo handling.
- Road-health integration.
- Dashboard statistics.

### Legacy or simulated

- In-memory reports and users.
- In-memory voting.
- In-memory photo storage.
- Seed road data.
- Simulated YOLO detection.
- In-memory dashboard calculations.

## 10. Conclusion

The backend contains useful business logic and working architectural foundations, but its responsibilities are split between Supabase and the legacy in-memory store.

The main backend requirement is to consolidate business logic, authentication, validation, persistence, and external integrations into a consistent architecture.