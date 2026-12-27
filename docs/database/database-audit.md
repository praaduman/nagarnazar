# Supabase Database Audit

## 1. Scope

Based on the Supabase SQL audit output supplied by the user. This is a database snapshot, not a migration. RLS was enabled and not forced on the three audited application tables: `profiles`, `reports`, `report_votes`.

## 2. Relationships

```text
auth.users -> profiles.id (PK/FK, ON DELETE CASCADE)
auth.users -> reports.duplicate_merged_by
profiles -> reports.user_id (FK, ON DELETE CASCADE)
profiles -> report_votes.user_id (FK, ON DELETE CASCADE)
reports -> report_votes.report_id (FK, ON DELETE CASCADE)
reports -> reports.duplicate_of (self-FK, ON DELETE RESTRICT)
```

## 3. `profiles`

| Column | Type | Null/default | Meaning |
|---|---|---|---|
| `id` | uuid | NOT NULL | PK; FK to `auth.users(id)` cascade delete |
| `full_name` | text | NOT NULL | Display name |
| `role` | text | NOT NULL, default `student` | Check: `student`, `admin` |
| `created_at` | timestamptz | default `now()` | Created time |

RLS policies: authenticated SELECT own profile (`auth.uid() = id`); authenticated UPDATE own profile. Grants: authenticated SELECT; service_role full. The grant output did not show authenticated UPDATE, despite the UPDATE policy. RLS policy does not itself grant SQL privilege.

## 4. `reports`

| Column | Type | Null/default | Meaning |
|---|---|---|---|
| `id` | uuid | NOT NULL, `gen_random_uuid()` | PK |
| `user_id` | uuid | NOT NULL | FK profiles.id, cascade delete |
| `category` | text | NOT NULL | `pothole`, `streetlight`, `waste`, `property`, `safety`, `environment` |
| `description` | text | NOT NULL, default `''` | User notes |
| `lat` | double precision | NOT NULL | Check -90 to 90 |
| `lng` | double precision | NOT NULL | Check -180 to 180 |
| `impact` | text | NOT NULL | `minor`, `moderate`, `severe` |
| `photo_url` | text | nullable | Source stores photo string here |
| `status` | text | NOT NULL, default `open` | `open`, `in_progress`, `resolved` |
| `created_at` | timestamptz | default `now()` | Created time |
| `updated_at` | timestamptz | default `now()` | Updated time |
| `ai_analysis` | jsonb | nullable | YOLO result |
| `duplicate_of` | uuid | nullable | Self-FK, delete restricted |
| `image_embedding` | vector | nullable | Source expects 512 dimensions |
| `duplicate_merged_at` | timestamptz | nullable | Merge timestamp |
| `duplicate_merged_by` | uuid | nullable | FK auth.users |

Constraints include primary key, category/impact/status checks, coordinate range checks, no-self-duplicate check and listed foreign keys.

RLS policies: public SELECT (`true`); authenticated INSERT when `auth.uid() = user_id`; authenticated UPDATE when `auth.uid() = user_id`. Grants: anon SELECT; authenticated SELECT and INSERT; service_role full. Authenticated UPDATE grant was not shown, despite the UPDATE policy.

Indexes reported: PK `id`; `user_id`; `status`; `category`; `created_at DESC`; `duplicate_of`; partial `(lat,lng)` where `duplicate_of IS NULL`. No `road_id` column was reported.

## 5. `report_votes`

| Column | Type | Null/default | Meaning |
|---|---|---|---|
| `report_id` | uuid | NOT NULL | FK reports.id, cascade delete |
| `user_id` | uuid | NOT NULL | FK profiles.id, cascade delete |
| `vote` | text | NOT NULL | Check `exists` or `fixed` |
| `created_at` | timestamptz | default `now()` | Created time |
| `updated_at` | timestamptz | default `now()` | Updated time |

Composite primary key `(report_id,user_id)` enforces one vote row per user/report. RLS: authenticated SELECT own votes. Grants: authenticated SELECT; service_role full. No authenticated direct write grants/policies were reported; writes use RPC.

## 6. Functions

| Function | Purpose |
|---|---|
| `admin_merge_reports(p_duplicate_id uuid,p_primary_id uuid)` | Admin-only duplicate merge; rejects self-merge, missing/already merged records and category mismatch; locks rows and records merger metadata |
| `admin_unmerge_report(p_duplicate_id uuid)` | Admin-only clearing of duplicate metadata |
| `admin_update_report_status(report_id uuid,new_status text)` | Admin-only validated status update and timestamp |
| `cast_report_vote(p_report_id uuid,p_vote text)` | Authenticated vote upsert; validates vote, locks report, rejects resolved report, returns counts and caller vote |
| `get_report_vote_summary(p_report_ids uuid[])` | Returns grouped vote counts and caller's vote |
| `handle_new_user()` | Creates profile after Auth signup, default role `student` |
| `rls_auto_enable()` | Event trigger enables RLS on new public tables; does not create policies |

All listed business RPCs are SECURITY DEFINER in the supplied output. Admin functions check `profiles.role = 'admin'` internally. `cast_report_vote` checks `auth.uid()` and accepted vote values. `get_report_vote_summary` was reported executable by anon and authenticated; it returns aggregate counts and `my_vote` for the caller.

## 7. Trigger

`on_auth_user_created`: `auth.users`, AFTER INSERT, executes `handle_new_user()`. The trigger inserts `profiles(id, full_name, role)`, using metadata `full_name` or fallback `Student`, and fixes role to `student`.

## 8. RPC execution permissions

The supplied output showed authenticated execute and anon execute false for admin merge, unmerge, status update and vote RPCs. `get_report_vote_summary` showed anon and authenticated execute. The audit output also included privilege fields for trigger/event-trigger pseudo-functions; those should not be treated as ordinary user-callable RPC permissions.

## 9. Storage

Bucket `report-images`:

| Setting | Value |
|---|---|
| Public | true |
| Max file size | 1,048,576 bytes (1 MiB) |
| MIME types | `image/jpeg`, `image/png`, `image/webp` |

Policies: public SELECT for this bucket; authenticated INSERT when bucket matches and first folder segment equals `auth.uid()`. No UPDATE or DELETE policy was returned. Grants output showed broad table verbs for anon/authenticated, but RLS still constrains row operations. Public bucket read means objects are publicly readable by URL.

The report form does not currently upload to this bucket; repository writes its photo string directly into `photo_url`.

## 10. Schema permissions and conclusions

The audit reported `public` schema USAGE true and CREATE false for anon, authenticated and service_role. Persistent schema supports profiles, reports, votes, AI JSON, vector embeddings and duplicate relationships. It has no road table or report-to-road foreign key. Authenticated UPDATE policies on profiles/reports do not match the authenticated UPDATE grants shown in the supplied output. Re-query before any migration or permission change.
