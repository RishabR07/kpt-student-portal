-- Test database connection and tables
-- Run this in Supabase SQL Editor to debug issues

-- 1. Check if profiles table exists and has data
SELECT COUNT(*) as profile_count FROM profiles;

-- 2. Check if user_roles table exists and has data  
SELECT COUNT(*) as role_count FROM user_roles;

-- 3. Show sample profiles
SELECT id, name, email, department, created_at 
FROM profiles 
ORDER BY created_at DESC 
LIMIT 5;

-- 4. Show sample roles
SELECT user_id, role 
FROM user_roles 
LIMIT 5;

-- 5. Check if current user has permissions
-- (This should show your user info if permissions are working)
SELECT 
  auth.uid() as current_user_id,
  auth.email() as current_user_email;
