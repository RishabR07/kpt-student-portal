#!/bin/bash

echo "🚀 Deploying Bulk Import Edge Function..."

# Navigate to supabase functions directory
cd supabase-functions/bulk-import-users

# Deploy the edge function
supabase functions deploy bulk-import-users --no-verify-jwt

echo "✅ Edge function deployed successfully!"
echo ""
echo "📋 Next Steps:"
echo "1. Set environment variables in Supabase Dashboard:"
echo "   - SUPABASE_URL: https://mufpdrysxrmbdexlrsjf.supabase.co"
echo "   - SUPABASE_SERVICE_ROLE_KEY: [Get from Supabase Dashboard > Settings > API]"
echo ""
echo "2. Test the bulk import in your admin dashboard"
echo "3. Check function logs in Supabase Dashboard if issues occur"
