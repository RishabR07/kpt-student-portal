# Quick Supabase Deployment Guide

## Option 1: Using Personal Access Token (Recommended)

1. Go to **[Supabase Account Settings → Tokens](https://supabase.com/dashboard/account/tokens)**
2. Click **Generate New Token**
3. Name it: `KPT Portal Deploy`
4. Copy the token
5. In PowerShell, run:

```powershell
$env:SUPABASE_ACCESS_TOKEN = "your-token-here"
npm run supabase:functions:deploy
```

## Option 2: Direct Supabase CLI Link

If you have the Supabase CLI working, you can manually link the project:

```bash
npx supabase projects list
npx supabase link --project-ref mufpdrysxrmbdexlrsjf
```

Then deploy:

```bash
npm run supabase:functions:deploy
```

## Option 3: Deploy via Supabase Dashboard UI

1. Go to **[Edge Functions Dashboard](https://supabase.com/dashboard/project/mufpdrysxrmbdexlrsjf/functions)**
2. Click **Create Function** for each:
   - `bulk-create-users`
   - `delete-user`
   - `reset-user-password`
   - `bulk-import-marks`
   - `bulk-import-students`
3. Copy the code from respective files in `supabase/functions/*/index.ts`
4. Paste into the dashboard editor
5. Click **Deploy**

## Option 4: Use supabase/supabase Docker image

If the CLI continues to have issues, you can use Docker:

```bash
docker run -it -v "%cd%":/workspace supabase/cli:latest functions deploy
```

---

**Recommended**: Try Option 1 (Personal Access Token) - it's the quickest!
