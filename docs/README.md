# NagarNazar — Current Technical Audit

**Audit snapshot:** 16 December 2026. **Basis:** supplied Next.js source archive and Supabase SQL audit output. This describes the current implementation, not a target design.

## Documents

- [Current architecture](architecture/current-architecture.md)
- [Backend and API audit](backend/backend-audit.md)
- [Supabase database audit](database/database-audit.md)
- [Frontend audit](frontend/frontend-audit.md)
- [AI service audit](ai/ai-service-audit.md)
- [Security and implementation gaps](security/security-and-gaps.md)
- [Local operations](operations/local-operations.md)

## Executive summary

NagarNazar is a Next.js 15 / React 19 / TypeScript application. Next.js App Router handlers provide the application backend. Supabase provides Auth, PostgreSQL and a Storage bucket. A separate FastAPI service provides YOLO image detection and CLIP embeddings. Campus road geometry is a static GeoJSON asset.

This is not an in-memory-only prototype: report creation, listing, voting, admin status changes, duplicate relationships and dashboard data use Supabase. However, the report image workflow does not upload to Storage; it stores a compressed data URL directly in `reports.photo_url`. The AI analysis route has no explicit application-user authentication check. The duplicate workflow fetches a caller-provided image string server-side, and report creation accepts client-supplied AI analysis and embeddings.

## Evidence and caveats

- **Source-confirmed:** directly visible in the supplied source snapshot.
- **Database-confirmed:** present in the Supabase SQL output supplied by the user; it is a snapshot and may have changed.
- **Not runtime-verified:** inferred from code but not proven through live deployment or end-to-end testing.

No production deployment, live DB write, full end-to-end journey, or build/test command was executed for this documentation pass. `package.json` defines `dev`, `build`, `start`, and `typecheck`; it has no test script. “Implemented” means present in source/schema, not production-certified.
