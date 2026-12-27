# Local Development and Operations

## 1. Next.js application

From project root:

```powershell
npm install
npm run dev
```

Checks/build:

```powershell
npm run typecheck
npm run build
```

There is no `test` script in the supplied `package.json`.

## 2. Environment variables

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/publishable key |
| `AI_SERVICE_URL` | FastAPI base URL used server-side |
| `AI_SERVICE_API_KEY` | Shared Next.js ↔ FastAPI secret |

Example `.env.local` placeholders:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
AI_SERVICE_URL=http://127.0.0.1:8000
AI_SERVICE_API_KEY=YOUR_SHARED_SECRET
```

Never commit `.env.local` or expose `AI_SERVICE_API_KEY` to browser code.

## 3. FastAPI service

The AI service is under `ai-service/`. It requires `ai-service/best.pt`, which is not included in the supplied source archive.

Example PowerShell startup:

```powershell
$env:AI_SERVICE_API_KEY="YOUR_SHARED_SECRET"
cd ai-service
.env\Scripts\Activate.ps1
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Run Next.js in another terminal from the project root using `npm run dev`. The key must match in both processes.

## 4. Supabase facts

The Auth trigger `on_auth_user_created` creates a `profiles` row with role `student`. Admin functions check the profile role. The `report-images` bucket is public, permits JPEG/PNG/WebP and has a 1 MiB limit. Its authenticated insert policy requires the user's UID as the first folder segment. Current report submission does not upload to this bucket.

## 5. Deployment boundaries

Deploy Next.js and FastAPI separately. Set `AI_SERVICE_URL` in the Next.js runtime to the FastAPI deployment and set the same `AI_SERVICE_API_KEY` in both services. Ensure `best.pt` is present on the AI host. CLIP model files may be downloaded/cached during startup. FastAPI does not need Supabase credentials.

## 6. Pre-deployment checks

- `npm run typecheck` and `npm run build` pass.
- Supabase URL/key configured correctly.
- Signup creates both Auth user and profile.
- Logged-in user can create/read reports.
- Voting and admin RPC operations work.
- AI `/predict` and `/embed` work through Next.js.
- FastAPI health reports both models ready.
- AI service key is not exposed to browser.
- Storage upload path is implemented and tested before relying on Storage for report images.
