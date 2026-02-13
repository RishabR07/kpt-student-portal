-- Debug script to check user_roles table constraints and existing data
-- Run this in Supabase SQL Editor

-- 1. Check existing roles in the database
SELECT DISTINCT role FROM user_roles;

-- 2. Check the constraint definition
SELECT conname, consrc 
FROM pg_constraint 
WHERE conrelid = 'user_roles'::regclass 
AND contype = 'c';

-- 3. Check table structure
\d user_roles;

-- 4. Try inserting a test role to see what works
-- (Uncomment to test)
-- INSERT INTO user_roles (user_id, role) VALUES ('test-id', 'student');
