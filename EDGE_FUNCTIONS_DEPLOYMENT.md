# Deploying Edge Functions to Supabase

## Method 1: Browser-Based Login (Easiest)

1. Run the login command:
```bash
npx supabase login
```

2. Press **Enter** - your browser will open automatically
3. Login with your Supabase account
4. Grant permission to Supabase CLI
5. Return to terminal (it will automatically detect authentication)

6. Deploy functions:
```bash
npx supabase functions deploy
```

## Method 2: Using Access Token (Alternative)

If you prefer not to open a browser, you can use a personal access token:

1. Go to [Supabase Dashboard](https://supabase.com/dashboard/account/tokens)
2. Click **Generate New Token**
3. Copy the token
4. In PowerShell, set the environment variable:

```powershell
$env:SUPABASE_ACCESS_TOKEN = "your-access-token-here"
```

5. Then deploy:
```bash
npx supabase functions deploy
```

## Verify Deployment

After deployment, you should see:
```
✓ Function bulk-create-users deployed
✓ Function delete-user deployed  
✓ Function reset-user-password deployed
✓ Function bulk-import-marks deployed
✓ Function bulk-import-students deployed
```

## Setting Environment Variables for Functions

1. Go to [Supabase Dashboard](https://supabase.com/dashboard/project/mufpdrysxrmbdexlrsjf/functions)
2. Click **Settings** button
3. Add these environment variables:
   - `SUPABASE_URL`: https://mufpdrysxrmbdexlrsjf.supabase.co
   - `SUPABASE_ANON_KEY`: Your anon key (from Settings → API)
   - `SUPABASE_SERVICE_ROLE_KEY`: Your service role key (⚠️ Sensitive - from Settings → API)

## Testing Functions Locally

```bash
npx supabase functions serve
```

Then in another terminal:
```bash
curl -X POST http://localhost:54321/functions/v1/bulk-create-users \
  -H "Content-Type: application/json" \
  -d '{"users": [{"email": "test@example.com", "password": "demo123", "name": "Test", "role": "student"}]}'
```

## Troubleshooting

**Error: "No API key found"**
- Make sure you've completed the login step
- Check that `.supabase/config.json` exists with your project ID

**Function returns 403 Unauthorized**
- Verify environment variables are set in Supabase dashboard
- Check that `SUPABASE_SERVICE_ROLE_KEY` is correctly set

**Function times out**
- Check database connection
- Verify all foreign key relationships exist
- Check Supabase database logs
