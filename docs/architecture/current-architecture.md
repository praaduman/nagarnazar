# NagarNazar – Current System Architecture

## 1. Overview

NagarNazar is a map-based civic infrastructure reporting and monitoring application. Users can report infrastructure problems, view reported issues on a campus map, verify existing reports, and compare routes based on road conditions.

The current application uses Next.js for both frontend rendering and backend API functionality. Supabase provides authentication and PostgreSQL database services.

**Important:** The current implementation uses a combination of Supabase-backed operations and legacy in-memory data. Not every feature is connected to persistent storage.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend framework | Next.js 15 |
| UI library | React |
| Language | TypeScript |
| Mapping | Leaflet, React Leaflet |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| API layer | Next.js API Routes |
| Validation | Zod |
| Map tiles | CARTO |
| Icons | Lucide React |

## 3. High-Level Architecture

```text
                  USER
                   |
                   v
          Next.js Application
                   |
          +--------+--------+
          |                 |
          v                 v
     Frontend UI       Server Components
          |                 |
          +--------+--------+
                   |
                   v
            Next.js API Routes
                   |
          +--------+--------+
          |                 |
          v                 v
    Supabase Services   In-Memory Store
          |                 |
     +----+----+       +----+------+
     |         |       |           |
     v         v       v           v
   Auth     PostgreSQL Roads    Reports
                         DRQI    Votes
                         Graph   Photos
```

This diagram represents the current implementation, not the intended future architecture.

## 4. Frontend Architecture

The frontend uses the Next.js App Router.

Main application pages:

- `/` – Landing page
- `/map` – Interactive campus map
- `/report` – Submit an infrastructure report
- `/my-reports` – View reports submitted by the current user
- `/saferoute` – Compare fastest and safer routes
- `/dashboard` – Administrative dashboard
- `/login` – User login
- `/signup` – User registration

Reusable components handle authentication state, report submission, map rendering, report tables, and route visualization.

`CampusMap` is responsible for rendering road geometries, report markers, route overlays, and location selection. It receives its data through component props.

## 5. Authentication Architecture

Supabase Auth handles user registration, login, and session management.

The current authentication flow:

1. User submits registration details.
2. Next.js signup API calls Supabase Auth.
3. Supabase creates the authentication account.
4. A database trigger creates the corresponding profile.
5. Login uses Supabase `signInWithPassword`.
6. The frontend retrieves the authenticated user and profile.
7. Middleware refreshes and verifies session claims.
8. Server-side helpers enforce authenticated and role-based page access.

Application roles are `student` and `admin`.

## 6. Backend Architecture

Next.js API Routes currently provide backend functionality.

The routes handle:

- Authentication signup
- Report creation and retrieval
- Report status updates
- Report voting
- Photo retrieval
- Road information
- SafeRoute calculations
- Dashboard statistics

However, these routes do not share a single persistent data layer. Some use Supabase directly, while others rely on the legacy in-memory store.

## 7. Data Storage

### Supabase PostgreSQL

Currently contains:

- `profiles`
- `reports`
- `report_votes`

It also contains database functions for report voting, administrative status updates, and profile creation after signup.

### In-Memory Store

The legacy store maintains:

- Seed users and reports
- Road data and road scores
- Report votes
- Photos
- Dashboard statistics
- Simulated detection results

Data held only in memory is not durable across application restarts and may not be shared consistently across server instances.

## 8. Road Health and Routing

The application contains a DRQI-style road health scoring algorithm.

It considers factors such as:

- Report category and severity
- Report age
- Confirmations
- Report status
- Road exposure

The routing module uses a static campus road graph and Dijkstra's algorithm.

It calculates a fastest route and a safer route using road-health-based cost adjustments.

Currently, the graph and road-health inputs are not fully connected to persistent database records.

## 9. Current Architectural Limitations

- Backend functionality is split between API routes and legacy in-memory logic.
- Report data is not consistently retrieved from one source.
- Road geometry and graph data are static.
- Photo storage is not integrated with Supabase Storage.
- AI detection is simulated rather than connected to an inference service.
- Dashboard statistics are based on in-memory data.
- Some frontend data contracts do not match the current Supabase API responses.

## 10. Architecture Status

The current architecture is suitable for understanding the application's existing features and prototype behavior, but the backend requires consolidation before it can serve as a reliable production system.