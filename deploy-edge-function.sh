#!/bin/bash

set -e

echo "Deploying edge function: bulk-create-students"

# Run from repository root
supabase functions deploy bulk-create-students --project-ref rynxnrgtqzreyrwqaqzr

echo "Deployment complete."
echo "Required secrets in Supabase:"
echo "- SUPABASE_URL"
echo "- SUPABASE_SERVICE_ROLE_KEY"
