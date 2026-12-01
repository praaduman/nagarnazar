# NagarNazar – Database Audit

## 1. Overview

NagarNazar currently uses Supabase PostgreSQL as its relational database and Supabase Auth for user authentication.

The database audit covers the existing schema, constraints, relationships, Row Level Security policies, permissions, functions, triggers, and indexes.

## 2. Existing Tables

The current public schema contains three application tables.

### 2.1 profiles

Stores application-level information associated with authenticated users.

| Column | Type | Constraint / Default |
|---|---|---|
| id | UUID | Primary Key |
| full_name | TEXT | NOT NULL |
| role | TEXT | NOT NULL, default `student` |
| created_at | TIMESTAMPTZ | Default `now()` |

Role constraint:

- `student`
- `admin`

### 2.2 reports

Stores submitted infrastructure reports.

| Column | Type | Constraint / Default |
|---|---|---|
| id | UUID | Primary Key, default `gen_random_uuid()` |
| user_id | UUID | NOT NULL |
| category | TEXT | NOT NULL |
| description | TEXT | NOT NULL, default empty string |
| lat | DOUBLE PRECISION | NOT NULL |
| lng | DOUBLE PRECISION | NOT NULL |
| impact | TEXT | NOT NULL |
| photo_url | TEXT | Nullable |
| status | TEXT | NOT NULL, default `open` |
| created_at | TIMESTAMPTZ | Default `now()` |
| updated_at | TIMESTAMPTZ | Default `now()` |

Constraints:

- `user_id` references `profiles.id`.
- `impact` accepts `minor`, `moderate`, or `severe`.
- `status` accepts `open`, `in_progress`, or `resolved`.

### 2.3 report_votes

Stores user votes on reports.

| Column | Type | Constraint / Default |
|---|---|---|
| report_id | UUID | Part of composite primary key |
| user_id | UUID | Part of composite primary key |
| vote | TEXT | NOT NULL |
| created_at | TIMESTAMPTZ | Default `now()` |
| updated_at | TIMESTAMPTZ | Default `now()` |

Constraints:

- Composite primary key: `(report_id, user_id)`.
- `report_id` references `reports.id` with `ON DELETE CASCADE`.
- `user_id` references `profiles.id` with `ON DELETE CASCADE`.
- `vote` accepts `exists` or `fixed`.

## 3. Table Relationships

```text
          profiles
             |
             | 1
             |
             | N
           reports
             |
             | 1
             |
             | N
        report_votes

profiles 1 -------- N report_votes
```

Foreign key relationships:

- One profile can create multiple reports.
- One report can receive votes from multiple users.
- One profile can vote on multiple reports.
- A user can have only one vote per report because of the composite primary key.

Deleting a referenced profile or report cascades to the associated records as defined by the foreign keys.

## 4. Missing Database Fields

The current schema does not contain several fields used by the legacy application model.

Examples:

- `road_id`
- Calculated severity score
- Detection results
- Detection confidence
- Duplicate/merged report reference
- Dedicated road graph or road geometry data

These are important gaps between the current database schema and the frontend/domain model.

## 5. Row Level Security (RLS)

RLS is enabled with the following policies.

| Table | Policy | Operation | Rule |
|---|---|---|---|
| profiles | Users can view own profile | SELECT | `auth.uid() = id` |
| profiles | Users can update own profile | UPDATE | `auth.uid() = id` |
| reports | Anyone can view reports | SELECT | `true` |
| reports | Authenticated users can create reports | INSERT | `auth.uid() = user_id` |
| reports | Users can update own reports | UPDATE | `auth.uid() = user_id` |
| report_votes | Users can view own votes | SELECT | `auth.uid() = user_id` |

No DELETE policies were found in the audited policy list.

RLS policies determine which rows can be accessed, but they do not independently grant table privileges.

## 6. Table Permissions

The audited table grants showed:

- `authenticated` has SELECT permission on `profiles`.
- `authenticated` has SELECT permission on `report_votes`.
- `anon` and `authenticated` have SELECT permission on `reports`.
- No INSERT or UPDATE grants for these roles appeared in the audited grant results.

This is a potential issue for direct report insertion and updates through the Supabase client. The effective permissions should be verified before relying on those operations.

## 7. Database Functions

### 7.1 handle_new_user()

- Trigger function executed after a new Supabase Auth user is created.
- Inserts a corresponding profile.
- Reads `full_name` from user metadata.
- Assigns the role `student` by default.
- Does not trust user-supplied role metadata.

### 7.2 cast_report_vote()

- Accepts a report ID and vote value.
- Requires an authenticated user.
- Validates the vote.
- Locks the target report.
- Prevents voting on resolved reports.
- Inserts or updates the user's vote.
- Returns confirmation counts and the user's current vote.
- Uses `SECURITY DEFINER`.

### 7.3 admin_update_report_status()

- Updates a report's status.
- Requires an authenticated user.
- Checks that the user has the `admin` role in `profiles`.
- Validates the new status.
- Updates `updated_at`.
- Uses `SECURITY DEFINER`.

### 7.4 rls_auto_enable()

- Event-trigger function.
- Automatically enables RLS on qualifying newly created public tables.
- Does not automatically create RLS policies.

## 8. Triggers

The following trigger was confirmed:

| Trigger | Table | Event | Function |
|---|---|---|---|
| on_auth_user_created | auth.users | AFTER INSERT | handle_new_user() |

This ensures that a profile is created when a new authentication account is registered.

## 9. Indexes

The audited indexes are:

- `profiles_pkey` on `profiles.id`
- `reports_pkey` on `reports.id`
- `report_votes_pkey` on `(report_id, user_id)`

Additional indexes may be needed depending on actual query patterns, especially for report status, category, user, creation date, and vote lookups.

## 10. RPC Permissions

Both `cast_report_vote()` and `admin_update_report_status()` have EXECUTE permission for authenticated users, as well as the database/service roles shown in the audit.

The functions perform their own authorization checks. In particular, access to the administrative function does not mean every authenticated user can update report status.

## 11. Database Audit Findings

### Implemented

- Core profile, report, and vote tables.
- Primary and foreign key constraints.
- RLS policies.
- Signup profile trigger.
- Database-level vote function.
- Database-level admin status update function.

### Potential issues

- Report insertion grants need verification.
- Profile UPDATE policy exists, but the audited authenticated table grants do not show UPDATE permission.
- No road association in the reports table.
- No persistent road geometry or graph tables.
- No database fields for AI detection results.
- Limited indexes for expected report queries.
- Report creation API and database permissions may not currently align.

## 12. Conclusion

The database provides a basic foundation for authentication, reports, and voting. However, it does not yet represent the full domain model used by the application.

The schema will need to evolve to support persistent road intelligence, report verification, image processing, and reliable route calculations.