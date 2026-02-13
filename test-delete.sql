-- Test to verify user deletion works
-- Run this in Supabase SQL Editor to check if users are being deleted

-- Check current users in profiles table
SELECT id, name, email, created_at 
FROM profiles 
ORDER BY created_at DESC;

-- Check current users in auth.users (if you have access)
-- Note: This might not work due to permissions
SELECT id, email, created_at 
FROM auth.users 
ORDER BY created_at DESC;

-- Check user_roles
SELECT user_id, role 
FROM user_roles;

-- Check students
SELECT user_id, roll_number 
FROM students;

-- Check teachers  
SELECT user_id, employee_id 
FROM teachers;
