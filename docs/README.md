# NagarNazar – Technical Documentation

This directory contains the technical documentation and implementation audit for NagarNazar.

## Documentation Structure

| Document | Description |
|---|---|
| [Current Architecture](./architecture/current-architecture.md) | Overview of the existing application architecture, technologies, and data flow. |
| [Database Audit](./database/database-audit.md) | Supabase schema, relationships, constraints, RLS policies, indexes, functions, and permissions. |
| [Backend Audit](./backend/backend-audit.md) | Existing API routes, authentication, business logic, and backend implementation. |
| [Implementation Gaps](./gaps/implementation-gaps.md) | Features that are incomplete, disconnected, simulated, or not yet implemented. |

## Project Overview

NagarNazar is a map-based civic infrastructure reporting and monitoring application. It allows users to report local infrastructure issues, view reports geographically, and assess road conditions.

The application also includes road-health scoring, issue verification, administrative report management, and route comparison.

## Current Technical Stack

- **Frontend:** Next.js 15, React, TypeScript
- **Mapping:** Leaflet, React Leaflet
- **Authentication:** Supabase Auth
- **Database:** Supabase PostgreSQL
- **Backend:** Next.js API Routes
- **Styling:** CSS
- **Validation:** Zod

## Documentation Scope

These documents describe the application's **current implementation**, based on the source-code and database audit.

They distinguish between:

- Functionality that is implemented and working.
- Functionality that is partially implemented.
- Legacy or in-memory functionality.
- Simulated functionality.
- Functionality that has not yet been implemented.

The proposed future architecture and NestJS migration plan will be documented separately after the current implementation audit is complete.