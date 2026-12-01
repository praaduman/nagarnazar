# NagarNazar – Implementation Gaps

## 1. Purpose

This document records the differences between the features presented by the application and their current backend implementation.

It distinguishes fully implemented functionality from partial, simulated, legacy, and missing functionality.

## 2. Feature Status Matrix

| Feature | Current Status | Main Gap |
|---|---|---|
| User registration | Implemented | Verify email confirmation configuration |
| User login | Implemented | Uses direct Supabase Auth |
| Session management | Implemented | Error-state handling needs improvement |
| Role-based access | Implemented | Runtime role validation could be strengthened |
| Interactive campus map | Implemented | Depends on static road data |
| Road geometry | Static | Not stored in database |
| Report submission | Partial | Database permissions and response contract need verification |
| Report retrieval | Partial | Raw database response does not match frontend model |
| My Reports | Legacy | Uses in-memory store |
| Admin dashboard | Legacy | Statistics and worklist use in-memory store |
| Report status updates | Partially integrated | Supabase RPC used |
| Report voting | Legacy | API uses in-memory store instead of database RPC |
| Photo upload | Not integrated | Supabase Storage upload missing |
| Photo retrieval | Legacy | Reads from in-memory store |
| Duplicate detection | Demo only | Not integrated with persistent report creation |
| Road association | Not implemented in database | No `road_id` field |
| AI image detection | Simulated | No actual inference service |
| DRQI scoring | Algorithm implemented | Uses in-memory report data |
| Fastest route | Implemented | Uses static road graph |
| Safer route | Implemented | Uses in-memory road-health scores |
| Dashboard statistics API | Legacy | Uses in-memory calculations |

## 3. Critical Data Consistency Issues

### 3.1 Two Different Data Sources

The application currently uses:

1. Supabase PostgreSQL for authentication and selected report operations.
2. The legacy in-memory store for roads, voting, photos, statistics, and several report views.

These two sources are not synchronized.

### 3.2 Frontend and API Contract Mismatch

The frontend expects a `ReportView` object containing fields such as:

- `title`
- `roadId`
- `roadName`
- `severity`
- `department`
- `confirmations`
- `fixedVotes`
- `hasPhoto`
- `detection`
- `mine`
- `myVote`
- `priority`

The Supabase reports table does not contain all these fields.

The current reports API returns raw database records, so frontend components expecting `ReportView` may not render correctly.

### 3.3 Report Creation

The frontend sends a report payload containing category, impact, description, coordinates, and an optional photo data URL.

The current API inserts report data into Supabase but does not complete the legacy workflow for:

- Nearest-road association.
- Duplicate detection and merging.
- Image storage.
- AI detection.
- Full `ReportView` response generation.

The audited grants also show a potential missing INSERT permission for authenticated users.

## 4. Missing Persistent Data Models

The database currently lacks persistent models for:

- Roads.
- Road geometry.
- Road graph connections.
- Road exposure or other road attributes.
- AI detection results.
- Duplicate report relationships.
- Report confirmation aggregates or other required voting summaries.

These models should be designed based on the final application requirements rather than copied blindly from the in-memory store.

## 5. AI Integration Gap

The existing detection function is a deterministic simulation.

It does not call a real machine-learning model.

A future AI service will need to support:

- Image upload.
- Image preprocessing.
- Model inference.
- Detection labels.
- Confidence scores.
- Result persistence.
- Failure handling.

## 6. Storage Gap

Photos are currently handled as compressed data URLs in the frontend and through the legacy in-memory store.

Supabase Storage is not integrated into the current report workflow.

A persistent storage workflow is required for reliable image uploads and retrieval.

## 7. Security and Database Permission Gaps

- Report INSERT permissions need verification.
- Profile UPDATE policy and table grants need to be aligned.
- Report creation and voting authorization should be enforced consistently.
- User roles should be validated at runtime.
- Database functions should retain their internal authorization checks.
- Any new tables should have deliberate RLS policies and grants.

## 8. Performance and Scalability Gaps

- The in-memory store is not durable.
- Static graph data limits dynamic road-network management.
- The current database has only basic primary-key indexes.
- Report filtering and aggregation will need query-specific indexing.
- Image inference should not block the main report API request for long-running processing.

## 9. Recommended Implementation Priorities

The following is a suggested order of work, not a completed implementation.

1. Finalize the persistent database schema.
2. Establish consistent report creation and retrieval contracts.
3. Move voting to the database RPC.
4. Integrate Supabase Storage.
5. Persist road geometry and graph relationships.
6. Move DRQI calculations to persistent report and road data.
7. Connect dashboard and My Reports to Supabase.
8. Integrate a real AI inference service.
9. Add suitable indexes, validation, logging, and tests.
10. Introduce background processing and caching where required.

## 10. Overall Assessment

NagarNazar already contains substantial frontend functionality and useful business logic, including mapping, DRQI scoring, graph-based routing, and role-based administrative workflows.

However, several features still depend on demo data or in-memory operations.

The main objective of the next development phase is to turn these disconnected features into a consistent, persistent, and maintainable backend system.