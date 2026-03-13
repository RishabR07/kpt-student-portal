# MySQL Migration (Hostinger) – What changes are required

This project is currently **Supabase-first**:
- Frontend calls Supabase directly (`@supabase/supabase-js`) for queries + auth.
- Database schema references Supabase auth (`auth.users`) and uses RLS policies.

Moving to a **Hostinger MySQL** database requires a **backend API**. A browser app must not connect to MySQL directly with DB credentials.

## 1) Create the MySQL schema

Use the translated schema:
- `backend/migrations/mysql/001_initial_schema.mysql.sql`

Run it in Hostinger phpMyAdmin (or any MySQL client).

## 2) Decide authentication

Supabase Auth does not exist in MySQL. You have two options:

### Option A (recommended for a clean MySQL migration): App-owned auth
- Create users in a `users` table (included in the MySQL schema file).
- Backend provides `/auth/login` and returns a JWT.
- Frontend stores JWT and sends it on API requests.

### Option B (hybrid): Keep Supabase Auth for login only
- Frontend still uses Supabase for login.
- Backend verifies Supabase JWTs and uses `user_id` to query MySQL.
- You are still dependent on Supabase (auth), but data lives in MySQL.

## 3) Add a backend API (required)

Hostinger shared hosting is usually easiest with **PHP**; Hostinger VPS can run **Node/Express**.

Your backend must:
- Read `MYSQL_*` from server environment (never from `VITE_*`).
- Implement the same queries currently done in the frontend services under `src/services/`.
- Enforce role checks (admin/teacher/student) that Supabase RLS used to enforce.

An env template is provided:
- `backend/migrations/mysql/.env.server.example`

A PHP API scaffold is included:
- `backend/php/README.md`

## 4) Switch the frontend from Supabase to API calls

Replace direct Supabase calls in:
- `src/services/*`
- pages/components that call `supabase.from(...)` directly

with calls like:
- `fetch(`${VITE_API_BASE_URL}/api/...`, { headers: { Authorization: `Bearer ${token}` } })`

## 5) Data migration

If you already have data in Supabase/Postgres:
- Export tables from Supabase (CSV).
- Import into MySQL (phpMyAdmin import).
- Keep UUIDs consistent (the MySQL schema uses `CHAR(36)` IDs).

## Important safety note (current repo)

Do not expose admin/service secrets in the frontend.
- Any `VITE_*` environment variables are bundled into the browser build.
- Do not hardcode service/admin keys in `src/lib/*`.
